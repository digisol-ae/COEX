'use server';

import { Types } from 'mongoose';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { asUser, requirePermission } from '@/lib/session';
import { repository } from '@/lib/repository';
import { UserModel } from '@coex/shared/core/models/user.model';
import { TaskModel } from '@coex/shared/tasks/models/task.model';
import { appBaseUrl, queueEmail } from '@/modules/core/services/email.service';
import { getTask } from '@/modules/tasks/services/task.service';
import { signFirstPartyInWorktello } from '@/modules/crm/services/agreement-signature.service';
import type { SignatureCapture } from '@coex/shared/crm/signature-capture';

export async function signRequest(id: string, consent: boolean, capture: SignatureCapture) {
  const actor = await requirePermission('contract.read');
  try {
    await asUser(actor, () => signFirstPartyInWorktello(id, consent, capture));
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not sign agreement.' };
  }
  revalidatePath('/requests');
  revalidatePath('/approvals');
  redirect('/approvals');
}

export async function reviewTaskRequest(form: FormData) {
  const complete = form.get('operation') === 'complete';
  const actor = await requirePermission(complete ? 'task.read.all' : 'task.manage');
  const id = String(form.get('taskId') ?? '');
  const reviewerId = String(form.get('reviewerId') ?? '');
  if (!Types.ObjectId.isValid(id)) return;
  await asUser(actor, async () => {
    const task = await getTask(id);
    if (!task) return;
    const { getSpace } = await import('@/modules/tasks/services/space.service');
    if (!complete && (await getSpace(String(task.spaceId)))?.teamIds?.length)
      throw new Error('Use the team review route for this project.');
    const tasks = repository(TaskModel);
    if (task.review?.teamId && (complete || !task.review.reviewedAt))
      throw new Error('Use the team review action for this request.');
    if (complete) {
      if (String(task.review?.requestedBy) === actor.id)
        throw new Error('You cannot review your own request.');
      await tasks.updateOne(
        { _id: task._id, 'review.reviewerId': actor.id, 'review.reviewedAt': null },
        { $set: { 'review.reviewedAt': new Date() } },
      );
    } else if (Types.ObjectId.isValid(reviewerId) && reviewerId !== actor.id) {
      const reviewer = await UserModel.findOne({
        _id: reviewerId,
        tenantId: actor.tenantId,
        status: 'active',
        deletedAt: null,
        role: { $in: ['tenant_admin', 'platform_admin'] },
      }).select('email');
      if (!reviewer) return;
      const saved = await tasks.updateOne(
        {
          _id: task._id,
          $or: [{ 'review.reviewerId': null }, { 'review.reviewedAt': { $ne: null } }],
        },
        {
          $set: {
            review: {
              reviewerId,
              requestedBy: actor.id,
              requestedAt: new Date(),
              reviewedAt: null,
            },
          },
        },
      );
      if (saved) {
        const queued = await queueEmail({
          kind: 'task_review_requested',
          to: reviewer.email,
          subject: `Task review requested: ${task.number} — ${task.title}`,
          text: `${actor.name} requested your review of ${task.number} — ${task.title}.\n\nOpen the task in Worktello:\n${appBaseUrl()}/tasks/${id}`,
        }).catch(() => false);
        if (!queued) {
          await tasks.updateOne(
            {
              _id: task._id,
              'review.requestedAt': saved.review?.requestedAt,
              'review.reviewedAt': null,
            },
            { $set: { review: task.review ?? null } },
          );
          throw new Error('The review email could not be queued. Check outbound email and retry.');
        }
      }
    }
  });
  revalidatePath('/requests');
  revalidatePath('/approvals');
  revalidatePath('/tasks/' + id);
}

export async function teamReviewAction(
  _previous: { error?: string; message?: string },
  form: FormData,
) {
  const actor = await requirePermission('task.read.own');
  const id = String(form.get('taskId') ?? '');
  try {
    const { requestTeamReview, completeTeamReview } =
      await import('@/modules/tasks/services/team-review.service');
    await asUser(actor, () =>
      form.get('operation') === 'complete'
        ? completeTeamReview(id, String(form.get('requestId') ?? ''))
        : requestTeamReview(
            id,
            String(form.get('teamId') ?? ''),
            String(form.get('requestId') ?? ''),
          ),
    );
    revalidatePath('/requests');
    revalidatePath('/approvals');
    revalidatePath('/tasks/' + id);
    return {
      message: form.get('operation') === 'complete' ? 'Review completed.' : 'Review assigned.',
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not process the review.' };
  }
}
