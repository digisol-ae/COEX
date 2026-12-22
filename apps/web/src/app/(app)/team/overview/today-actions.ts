'use server';
import { revalidatePath } from 'next/cache';
import { asUser, requirePermission } from '@/lib/session';
import {
  assignMemberAndCommit,
  assignSelfAndCommit,
  changeCommitment,
  saveTodayView,
} from '@/modules/tasks/services/daily-commitment.service';

export async function commitmentAction(input: Parameters<typeof changeCommitment>[0]) {
  const user = await requirePermission('task.read.own');
  try {
    await asUser(user, () => changeCommitment(input));
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not update commitment.' };
  }
  revalidatePath('/', 'layout');
  return {};
}
export async function commitTodayAction(taskId: string, userId?: string) {
  const user = await requirePermission('task.read.own');
  try {
    await asUser(user, () =>
      userId ? assignMemberAndCommit(taskId, userId) : assignSelfAndCommit(taskId),
    );
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not commit task.' };
  }
  revalidatePath('/', 'layout');
  return {};
}

export async function saveTodayViewAction(view: 'cards' | 'list') {
  const user = await requirePermission('task.read.own');
  try {
    await asUser(user, () => saveTodayView(view));
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not save view preference.' };
  }
  revalidatePath('/team/overview');
  return {};
}

export async function manageTeamTaskAction(
  input: Parameters<
    typeof import('@/modules/tasks/services/daily-commitment.service').manageTeamTask
  >[0],
) {
  const user = await requirePermission('task.manage');
  try {
    const { manageTeamTask } = await import('@/modules/tasks/services/daily-commitment.service');
    await asUser(user, () => manageTeamTask(input));
    revalidatePath('/', 'layout');
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not update task.' };
  }
}

export async function reviewTeamTaskAction(taskId: string, requestId: string) {
  const user = await requirePermission('task.manage');
  try {
    const { completeTeamReview } = await import('@/modules/tasks/services/team-review.service');
    await asUser(user, () => completeTeamReview(taskId, requestId));
    revalidatePath('/', 'layout');
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not complete review.' };
  }
}
