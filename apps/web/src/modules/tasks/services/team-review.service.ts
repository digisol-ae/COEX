import { randomUUID, createHash } from 'node:crypto';
import { Types } from 'mongoose';
import { TeamModel } from '@coex/shared/core/models/team.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import { SpaceModel } from '@coex/shared/tasks/models/space.model';
import { TaskModel } from '@coex/shared/tasks/models/task.model';
import { permissionsFor } from '@coex/shared/core/permissions';
import { repository } from '@/lib/repository';
import { getContext, runWithContext } from '@/lib/tenant-context';
import { connectToDatabase } from '@/lib/db';
import { recordAudit } from '@/modules/core/services/audit.service';
import { getTask } from './task.service';
import { activeTeamFilter, actorTeamIds } from './team-scope.service';
import { actorIsAdministrator } from './access.service';

function contentHash(task: InstanceType<typeof TaskModel>) {
  return createHash('sha256')
    .update(
      JSON.stringify([
        task.title,
        task.description,
        task.spaceId,
        task.folderId,
        task.status,
        task.priority,
        task.assigneeIds,
        task.subtasks,
        task.startAt,
        task.endAt,
        task.estimateMinutes,
      ]),
    )
    .digest('hex');
}

async function eligibleReviewer(
  taskId: string,
  team: InstanceType<typeof TeamModel>,
  requesterId: string,
) {
  for (const [route, id] of [
    ['primary', team.primaryManagerId],
    ['backup', team.backupManagerId],
  ] as const) {
    if (
      !id ||
      String(id) === requesterId ||
      !team.managerIds.some((manager) => String(manager) === String(id))
    )
      continue;
    const person = await repository(UserModel).findById(id);
    if (
      !person ||
      person.status !== 'active' ||
      person.mustChangePassword ||
      person.role === 'client_contact' ||
      !permissionsFor(person).has('task.manage') ||
      !permissionsFor(person).has('task.read.own')
    )
      continue;
    const visible = await runWithContext(
      { ...getContext(), userId: person._id, isPlatformAdmin: person.role === 'platform_admin' },
      () => getTask(taskId),
    );
    if (visible) return { id: person._id, name: person.name, route };
  }
  return null;
}
async function requireActor() {
  await connectToDatabase();
  const person = await repository(UserModel).findById(getContext().userId);
  if (
    !person ||
    person.status !== 'active' ||
    person.mustChangePassword ||
    person.role === 'client_contact' ||
    !permissionsFor(person).has('task.manage') ||
    !permissionsFor(person).has('task.read.own')
  )
    throw new Error('Task review access denied.');
  return person;
}
export async function teamReviewOptions(taskId: string) {
  if (!(await getTask(taskId))) return [];
  const task = await repository(TaskModel).findById(taskId);
  const project = task ? await repository(SpaceModel).findById(task.spaceId) : null;
  if (!project?.teamIds.length) return [];
  const allowed = await actorTeamIds();
  const admin = await actorIsAdministrator();
  const teams = await repository(TeamModel)
    .find({
      $and: [
        activeTeamFilter(),
        {
          _id: {
            $in: project.teamIds.filter(
              (id) => admin || allowed.some((own) => String(own) === String(id)),
            ),
          },
        },
      ],
    })
    .sort({ name: 1 });
  return Promise.all(
    teams.map(async (team) => {
      const reviewer = await eligibleReviewer(taskId, team, String(getContext().userId));
      return {
        id: String(team._id),
        name: team.name,
        reviewer: reviewer ? `${reviewer.name} (${reviewer.route})` : null,
      };
    }),
  );
}
export async function requestTeamReview(taskId: string, teamId: string, expectedRequestId = '') {
  const requester = await requireActor();
  const options = await teamReviewOptions(taskId);
  if (!options.some((team) => team.id === teamId))
    throw new Error('Choose one of this project’s teams within your scope.');
  const db = await connectToDatabase();
  await db.connection.transaction(async (session) => {
    const team = await repository(TeamModel).updateOne(
      { _id: teamId, ...activeTeamFilter() },
      { $inc: { reviewMutex: 1 } },
      { session },
    );
    const task = await repository(TaskModel).findById(taskId, { session });
    const project = task
      ? await repository(SpaceModel).updateOne(
          { _id: task.spaceId, teamIds: new Types.ObjectId(teamId) },
          { $inc: { reviewMutex: 1 } },
          { session },
        )
      : null;
    if (!team || !task || !project || !(await getTask(taskId)))
      throw new Error('Team or project access changed. Reload before requesting review.');
    if (
      task.review?.reviewerId &&
      !task.review.reviewedAt &&
      (String(task.review.requestedBy) !== String(requester._id) ||
        (task.review.requestId ?? '') !== expectedRequestId)
    )
      throw new Error('A review is already pending or changed. Reload it.');
    const reviewer = await eligibleReviewer(taskId, team, String(requester._id));
    if (!reviewer)
      throw new Error(
        'No independent eligible reviewer is available. Configure a primary or backup manager with access to this work.',
      );
    const before = task.review;
    const saved = await repository(TaskModel).updateOne(
      {
        _id: task._id,
        'review.requestId': task.review?.requestId ?? null,
        'review.reviewedAt': task.review?.reviewedAt ?? null,
      },
      {
        $set: {
          review: {
            reviewerId: reviewer.id,
            requestedBy: requester._id,
            requestedAt: new Date(),
            reviewedAt: null,
            teamId: team._id,
            teamRevision: team.revision,
            requestId: randomUUID(),
            contentHash: contentHash(task),
            route: reviewer.route,
          },
        },
      },
      { session },
    );
    if (!saved) throw new Error('This review changed. Reload it.');
    await recordAudit(
      {
        action: 'task.review.routed',
        entityType: 'Task',
        entityId: task._id,
        before,
        after: saved.review,
      },
      session,
    );
  });
}
export async function completeTeamReview(taskId: string, requestId: string) {
  const actor = await requireActor();
  if (!(await getTask(taskId))) throw new Error('Task not found or no longer accessible.');
  const db = await connectToDatabase();
  await db.connection.transaction(async (session) => {
    const task = await repository(TaskModel).findOne(
      {
        _id: taskId,
        'review.requestId': requestId,
        'review.reviewerId': actor._id,
        'review.reviewedAt': null,
      },
      { session },
    );
    if (!task?.review?.teamId || String(task.review.requestedBy) === String(actor._id))
      throw new Error('This review is not awaiting your decision.');
    if (task.review.contentHash !== contentHash(task))
      throw new Error('The task changed. Ask the requester to refresh the reviewer.');
    const team = await repository(TeamModel).updateOne(
      {
        _id: task.review.teamId,
        revision: task.review.teamRevision,
        ...activeTeamFilter(),
        managerIds: actor._id,
      },
      { $inc: { reviewMutex: 1 } },
      { session },
    );
    const project = await repository(SpaceModel).updateOne(
      { _id: task.spaceId, teamIds: task.review.teamId },
      { $inc: { reviewMutex: 1 } },
      { session },
    );
    if (!team || !project || !(await getTask(taskId)))
      throw new Error('The team or policy changed. Ask the requester to refresh the reviewer.');
    const saved = await repository(TaskModel).updateOne(
      { _id: task._id, 'review.requestId': requestId, 'review.reviewedAt': null },
      { $set: { 'review.reviewedAt': new Date() } },
      { session },
    );
    if (!saved) throw new Error('This review was already completed or replaced.');
    await recordAudit(
      {
        action: 'task.review.completed',
        entityType: 'Task',
        entityId: task._id,
        after: { requestId, reviewerId: String(actor._id), teamId: String(team._id) },
      },
      session,
    );
  });
}
