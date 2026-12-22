import { todayRecordedWork } from './today-activity.service';
import { formatDate } from '@coex/shared/core/date-format';
import mongoose from 'mongoose';
import { DailyCommitmentModel } from '@coex/shared/tasks/models/daily-commitment.model';
import { TaskModel } from '@coex/shared/tasks/models/task.model';
import { TeamModel } from '@coex/shared/core/models/team.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import { STAFF_ROLES, permissionsFor } from '@coex/shared/core/permissions';
import { taskAssigneeIds } from '@coex/shared/tasks/assignees';
import { parseDateTimeInput, toDateTimeInput } from '@coex/shared/tasks/dates';
import { officeDate } from '@coex/shared/tasks/office-day';
import { connectToDatabase } from '@/lib/db';
import { getContext } from '@/lib/tenant-context';
import { repository } from '@/lib/repository';
import { toObjectId } from '@/lib/ids';
import { assertModuleAccess } from '@/modules/core/services/module-access.service';
import { alertStaff, appBaseUrl } from '@/modules/core/services/email.service';
import { activeTeamFilter } from './team-scope.service';
import { getTask, listTasks, patchTask, assignableUserIdsForTask } from './task.service';

async function actor() {
  await assertModuleAccess('tasks');
  await connectToDatabase();
  const person = await repository(UserModel).findById(getContext().userId);
  if (
    !person ||
    person.status !== 'active' ||
    person.mustChangePassword ||
    person.role === 'client_contact' ||
    !permissionsFor(person).has('task.read.own')
  )
    throw new Error('Work access denied.');
  return person;
}

/** Flat team reporting; project membership alone never grants people reporting access. */
export async function reportingMembers() {
  const person = await actor();
  const all = permissionsFor(person).has('task.read.all');
  const teams = all
    ? []
    : await repository(TeamModel)
        .find({
          $and: [
            activeTeamFilter(),
            { $or: [{ managerIds: person._id }, { captainIds: person._id }] },
          ],
        })
        .select('memberIds captainIds');
  const ids = [
    ...new Set(teams.flatMap((team) => [...team.memberIds, ...team.captainIds].map(String))),
  ];
  return repository(UserModel)
    .find({
      status: 'active',
      role: { $in: [...STAFF_ROLES] },
      ...(all ? {} : { _id: { $in: ids } }),
    })
    .select('name')
    .sort({ name: 1 })
    .lean();
}

async function leadersFor(userId: string) {
  const teams = await repository(TeamModel).find({
    $and: [
      activeTeamFilter(),
      { $or: [{ memberIds: toObjectId(userId) }, { captainIds: toObjectId(userId) }] },
    ],
  });
  const ids = [
    ...new Set(teams.flatMap((team) => [...team.managerIds, ...team.captainIds].map(String))),
  ];
  const people = await repository(UserModel).find({
    _id: { $in: ids },
    status: 'active',
    role: { $in: [...STAFF_ROLES] },
  });
  return people.filter((p) => permissionsFor(p).has('task.read.own')).map((p) => String(p._id));
}

async function notify(
  userIds: string[],
  title: string,
  body: string,
  taskId: string,
  memberId?: string,
) {
  // Access is rechecked for each recipient; private tasks are never disclosed by reporting.
  const task = await getTask(taskId);
  if (!task) return;
  const allowed = await assignableUserIdsForTask(task);
  for (const userId of new Set(userIds)) {
    if (allowed && !allowed.includes(userId)) continue;
    try {
      await alertStaff(
        'commitment_changed',
        userId,
        title,
        [
          body,
          `${appBaseUrl()}${userId === memberId ? '/my-desk' : '/team/overview'}`,
          `${appBaseUrl()}/tasks/${taskId}`,
        ],
        {
          evenIfSelf: true,
          sourceModule: 'tasks',
          url: userId === memberId ? '/my-desk' : '/team/overview',
        },
      );
    } catch (error) {
      console.error('Commitment notification could not be queued:', error);
    }
  }
}

/** Idempotent dated record. Removal never deletes a day's commitment or its denominator. */
export async function addCommitment(taskId: string, userId: string, workDate = officeDate()) {
  const person = await actor();
  const task = await getTask(taskId);
  if (workDate !== officeDate()) throw new Error('Choose today for a new commitment.');
  if (task?.isClosed) throw new Error('This task is already complete.');
  if (!task || !taskAssigneeIds(task).includes(userId))
    throw new Error('Choose a task assigned to this member.');
  if (
    userId !== String(person._id) &&
    !(await reportingMembers()).some((p) => String(p._id) === userId)
  )
    throw new Error('This member is outside your reporting scope.');
  const { tenantId } = getContext();
  const existing = await DailyCommitmentModel.findOne({ tenantId, taskId, userId, workDate });
  if (existing?.movedTo) throw new Error('This commitment was moved to ' + existing.movedTo + '.');
  if (existing?.removedAt) {
    await DailyCommitmentModel.updateOne(
      { _id: existing._id, tenantId, revision: existing.revision },
      {
        $set: { removedAt: null },
        $inc: { revision: 1 },
        $push: { history: { action: 'restored', actorId: person._id, at: new Date() } },
      },
    );
    return;
  }
  const result = await DailyCommitmentModel.updateOne(
    { tenantId, taskId, userId, workDate },
    {
      $setOnInsert: {
        addedById: person._id,
        history: [{ action: 'added', actorId: person._id, at: new Date() }],
      },
    },
    { upsert: true },
  );
  if (result.upsertedCount) {
    await notify(
      [userId, ...(await leadersFor(userId))],
      `Today's commitment: ${task.number}`,
      `${person.name} added ${task.title} for ${formatDate(workDate)}.`,
      taskId,
      userId,
    );
  }
}

/** Called after task writes: deadlines today enter today's commitments immediately. */
export async function commitAssignedToday(taskId: string) {
  const task = await getTask(taskId);
  if (!task?.endAt || officeDate(task.endAt) !== officeDate() || task.isClosed) return;
  for (const userId of taskAssigneeIds(task)) {
    // A task manager can assign within a project without becoming this member's reporting leader.
    const { tenantId, userId: addedById } = getContext();
    await DailyCommitmentModel.updateOne(
      { tenantId, taskId, userId, workDate: officeDate() },
      {
        $setOnInsert: {
          addedById,
          history: [{ action: 'assigned for today', actorId: addedById, at: new Date() }],
        },
      },
      { upsert: true },
    );
  }
}

export async function assignSelfAndCommit(taskId: string) {
  const person = await actor();
  if (!permissionsFor(person).has('task.manage'))
    throw new Error('Task assignment access required.');
  const task = await getTask(taskId);
  if (!task) throw new Error('Task not found.');
  const id = String(person._id);
  if (!task.assigneeIds.map(String).includes(id))
    await patchTask(taskId, { assigneeIds: [...task.assigneeIds.map(String), id] });
  await addCommitment(taskId, id);
}

export async function changeCommitment(input: {
  id: string;
  revision: number;
  action:
    | 'complete'
    | 'reopen'
    | 'remove'
    | 'restore'
    | 'block'
    | 'resolve'
    | 'request'
    | 'accept'
    | 'decline';
  reason?: string;
  date?: string;
}) {
  const person = await actor();
  const { tenantId } = getContext();
  const row = await DailyCommitmentModel.findOne({ _id: toObjectId(input.id), tenantId });
  if (!row) throw new Error('Commitment not found.');
  const task = await getTask(String(row.taskId));
  if (!task) throw new Error('This task is no longer available to you.');
  const own = String(row.userId) === String(person._id);
  const review = input.action === 'accept' || input.action === 'decline';
  const resolving = input.action === 'resolve';
  const leader = (await reportingMembers()).some((p) => String(p._id) === String(row.userId));
  if (review || resolving ? !leader || own : !own)
    throw new Error('You cannot change this commitment.');
  if (resolving && !permissionsFor(person).has('task.manage'))
    throw new Error('Task management access denied.');
  if (!review && row.workDate !== officeDate())
    throw new Error('Only today’s commitments can be changed.');
  if (
    !review &&
    !taskAssigneeIds(task).includes(resolving ? String(row.userId) : String(person._id))
  )
    throw new Error('You are no longer assigned to this task.');
  if (row.movedTo && !review) throw new Error('This commitment has been moved to another day.');
  if (row.requestStatus === 'pending' && ['remove', 'complete'].includes(input.action))
    throw new Error('Your day-change request is pending. Ask your leader to review it first.');
  const reason = input.reason?.trim() ?? '';
  if (reason.length > 1000) throw new Error('Use at most 1,000 characters.');
  const set: Record<string, unknown> = {};
  switch (input.action) {
    case 'complete':
      if (row.removedAt || row.movedTo)
        throw new Error('Restore this commitment before completing it.');
      if (task.subtasks.some((s) => String(s.assigneeId) === String(person._id) && !s.done))
        throw new Error('Complete your assigned subtasks first.');
      set.completedAt = new Date();
      set.reopenedAt = null;
      break;
    case 'reopen':
      set.completedAt = null;
      set.reopenedAt = new Date();
      break;
    case 'remove':
      set.removedAt = new Date();
      break;
    case 'restore':
      if (row.movedTo) throw new Error('This commitment was moved by your leader.');
      set.removedAt = null;
      break;
    case 'block':
      set.blocker = reason;
      break;
    case 'resolve':
      if (!row.blocker || row.removedAt || row.completedAt)
        throw new Error('This blocker is no longer open.');
      if (!reason) throw new Error('Add a resolution note.');
      set.blocker = '';
      break;
    case 'request': {
      if (!reason) throw new Error('Give a reason for requesting another day.');
      if (!(await leadersFor(String(row.userId))).some((id) => id !== String(person._id)))
        throw new Error('No team leader is configured to review your request.');
      const date = input.date ?? '';
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        date <= officeDate() ||
        Number.isNaN(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date
      )
        throw new Error('Choose a valid future day.');
      if (row.requestStatus === 'pending') throw new Error('A request is already pending.');
      if (row.completedAt || row.removedAt || row.movedTo)
        throw new Error('Only an active commitment can be moved.');
      Object.assign(set, {
        requestedDate: date,
        requestReason: reason,
        requestStatus: 'pending',
        reviewedById: null,
      });
      break;
    }
    case 'accept':
    case 'decline':
      if (row.requestStatus !== 'pending')
        throw new Error('This request has already been reviewed.');
      if (input.action === 'accept' && (!row.requestedDate || row.requestedDate <= officeDate()))
        throw new Error('The requested day has passed. Ask the member to choose another day.');
      Object.assign(set, {
        requestStatus: input.action === 'accept' ? 'accepted' : 'declined',
        reviewedById: person._id,
      });
      if (input.action === 'accept') set.movedTo = row.requestedDate;
      break;
    default:
      throw new Error('Unknown commitment action.');
  }
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const changed = await DailyCommitmentModel.updateOne(
        { _id: row._id, tenantId, revision: input.revision },
        {
          $set: set,
          $inc: { revision: 1 },
          $push: {
            history: {
              action: input.action,
              actorId: person._id,
              at: new Date(),
              detail: [resolving ? `Blocker: ${row.blocker}` : '', reason, input.date]
                .filter(Boolean)
                .join(' · '),
            },
          },
        },
        { session },
      );
      if (!changed.modifiedCount)
        throw new Error('This commitment changed. Refresh and try again.');
      if (input.action === 'accept') {
        await DailyCommitmentModel.updateOne(
          { tenantId, userId: row.userId, taskId: row.taskId, workDate: row.requestedDate },
          {
            $setOnInsert: {
              addedById: person._id,
              history: [
                { action: 'moved from ' + row.workDate, actorId: person._id, at: new Date() },
              ],
            },
          },
          { upsert: true, session },
        );
      }
    });
  } finally {
    await session.endSession();
  }
  if (['request', 'block', 'resolve', 'accept', 'decline'].includes(input.action))
    await notify(
      review || resolving ? [String(row.userId)] : await leadersFor(String(row.userId)),
      `[${task.number}] ${resolving ? 'Blocker resolved' : input.action === 'block' ? (reason ? 'Blocker flagged' : 'Blocker cleared') : input.action === 'request' ? 'Different day requested' : 'Request ' + set.requestStatus}`,
      `${person.name}: ${task.title}\n${reason || row.requestReason}${input.date || row.requestedDate ? '\nRequested day: ' + formatDate(input.date || row.requestedDate) : ''}`,
      String(task._id),
      review || resolving ? String(row.userId) : undefined,
    );
}

export async function loadDailyCommitments(ownOnly = false) {
  const person = await actor();
  const members = ownOnly ? [{ _id: person._id, name: person.name }] : await reportingMembers();
  const { tenantId } = getContext();
  const workDate = officeDate();
  const rows = await DailyCommitmentModel.find({
    tenantId,
    userId: { $in: members.map((p) => p._id) },
    workDate,
  })
    .sort({ createdAt: 1 })
    .lean();
  // Reapply task visibility, including private spaces and folders, on every read.
  const tasks = await listTasks({ includeClosed: true, personalWork: 'all' });
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const recordedWork = await todayRecordedWork(
    person,
    members.map((p) => String(p._id)),
    tasks,
    workDate,
    ownOnly,
  );
  const raw = await TaskModel.find({ tenantId, _id: { $in: tasks.map((t) => toObjectId(t.id)) } })
    .select('mySubtaskDoneByIds review')
    .lean();
  const doneBy = new Map(raw.map((t) => [String(t._id), (t.mySubtaskDoneByIds ?? []).map(String)]));
  const reviews = new Map(raw.map((t) => [String(t._id), t.review]));
  const canManage = permissionsFor(person).has('task.manage');
  const people = members.map((member) => {
    const id = String(member._id);
    const commitments = rows
      .filter((r) => String(r.userId) === id && byId.has(String(r.taskId)))
      .map((r) => {
        const task = byId.get(String(r.taskId))!;
        // Shared task closure cannot claim another person's commitment completion.
        const done =
          !r.removedAt &&
          !r.movedTo &&
          Boolean(
            r.completedAt ||
            (!r.reopenedAt &&
              (doneBy.get(task.id)?.includes(id) ||
                (taskAssigneeIds(task).length === 1 && task.isClosed))),
          );
        return {
          id: String(r._id),
          revision: r.revision,
          taskId: task.id,
          number: task.number,
          title: task.title,
          project: task.spaceName,
          status: task.status,
          dueDate: task.endAt ? officeDate(task.endAt) : null,
          done,
          removed: Boolean(r.removedAt),
          movedTo: r.movedTo,
          blocker: r.blocker,
          requestedDate: r.requestedDate,
          requestReason: r.requestReason,
          requestStatus: r.requestStatus,
          history: r.history.map((h) => ({
            action: h.action,
            detail: h.detail,
            at: h.at.toISOString(),
          })),
        };
      });
    const selected = new Set(
      commitments.filter((r) => !r.removed && !r.movedTo).map((r) => r.taskId),
    );
    const dueUncommitted = tasks.filter(
      (t) =>
        !t.isClosed &&
        taskAssigneeIds(t).includes(id) &&
        t.endAt &&
        officeDate(t.endAt) === workDate &&
        !selected.has(t.id),
    );
    return {
      id,
      name: member.name,
      commitments,
      managementTasks: tasks
        .filter((task) => taskAssigneeIds(task).includes(id))
        .map((task) => {
          const review = reviews.get(task.id);
          return {
            id: task.id,
            number: task.number,
            title: task.title,
            project: task.spaceName,
            priority: task.priority,
            status: task.status,
            isClosed: task.isClosed,
            overdue: !task.isClosed && task.isOverdue,
            endAt: task.endAt ? toDateTimeInput(task.endAt) : null,
            dueDate: task.endAt ? officeDate(task.endAt) : null,
            lastUpdate: task.lastActivityAt.toISOString(),
            reviewPending: Boolean(review?.reviewerId && !review.reviewedAt),
            reviewRequestedAt: review?.requestedAt?.toISOString() ?? null,
            reviewId: review?.requestId ?? '',
            canReview:
              canManage &&
              Boolean(
                review?.requestId &&
                !review.reviewedAt &&
                String(review.reviewerId) === String(person._id) &&
                String(review.requestedBy) !== String(person._id),
              ),
          };
        }),
      recordedWork: recordedWork?.get(id) ?? null,
      dueUncommitted: dueUncommitted.map((t) => ({
        id: t.id,
        title: t.title,
        number: t.number,
        canCommit: !commitments.some((r) => r.taskId === t.id && r.movedTo),
      })),
      total: commitments.length,
      completed: commitments.filter((r) => r.done).length,
      blocked: commitments.filter((r) => !r.done && !r.removed && !r.movedTo && r.blocker).length,
      requests: commitments.filter((r) => r.requestStatus === 'pending').length,
    };
  });
  const olderRequests = await DailyCommitmentModel.find({
    tenantId,
    userId: { $in: members.map((p) => p._id) },
    workDate: { $lt: workDate },
    requestStatus: 'pending',
  })
    .sort({ workDate: 1 })
    .lean();
  const memberNames = new Map(members.map((p) => [String(p._id), p.name]));
  const pendingEarlier = olderRequests
    .filter((r) => byId.has(String(r.taskId)))
    .map((r) => ({
      id: String(r._id),
      revision: r.revision,
      memberId: String(r.userId),
      memberName: memberNames.get(String(r.userId))!,
      taskId: String(r.taskId),
      title: byId.get(String(r.taskId))!.title,
      workDate: r.workDate,
      requestedDate: r.requestedDate,
      reason: r.requestReason,
    }));
  return {
    workDate,
    people,
    canManage,
    activityAvailable: recordedWork !== null,
    actorId: String(person._id),
    viewPreference: person.teamTodayView ?? null,
    pendingEarlier,
    availableTasks: tasks
      .filter((t) => !t.isClosed)
      .map((t) => ({
        id: t.id,
        title: t.title,
        number: t.number,
        assigned: taskAssigneeIds(t).includes(String(person._id)),
      })),
  };
}

export async function notifySelfAssignment(taskId: string, memberId: string) {
  const task = await getTask(taskId);
  if (task)
    await notify(
      (await leadersFor(memberId)).filter((id) => id !== memberId),
      `Self-assignment: ${task.number}`,
      `${task.title} was self-assigned.`,
      taskId,
    );
}

export async function assignMemberAndCommit(taskId: string, userId: string) {
  const person = await actor();
  if (
    String(person._id) !== userId &&
    !(await reportingMembers()).some((p) => String(p._id) === userId)
  )
    throw new Error('This member is outside your reporting scope.');
  const task = await getTask(taskId);
  if (!task) throw new Error('Task not found.');
  if (!taskAssigneeIds(task).includes(userId)) {
    if (!permissionsFor(person).has('task.manage'))
      throw new Error('Task assignment access required.');
    await patchTask(taskId, { assigneeIds: [...task.assigneeIds.map(String), userId] });
  }
  await addCommitment(taskId, userId);
}

export async function listDailyTaskIds() {
  await actor();
  const { tenantId, userId } = getContext();
  return (
    await DailyCommitmentModel.find({
      tenantId,
      userId,
      workDate: officeDate(),
      removedAt: null,
      movedTo: null,
    }).select('taskId')
  ).map((row) => String(row.taskId));
}

export async function saveTodayView(view: 'cards' | 'list') {
  const person = await actor();
  if (view !== 'cards' && view !== 'list') throw new Error('Choose Card view or List view.');
  await repository(UserModel).updateOne({ _id: person._id }, { $set: { teamTodayView: view } });
}

/** Team-drawer mutations retain task visibility, membership validation and existing audit rules. */
export async function manageTeamTask(input: {
  taskId: string;
  memberId: string;
  priority: 'urgent' | 'high' | 'normal' | 'low';
  endAt: string | null;
  replacementId?: string;
}) {
  const person = await actor();
  if (!permissionsFor(person).has('task.manage')) throw new Error('Task management access denied.');
  const roster = await reportingMembers();
  if (!roster.some((member) => String(member._id) === input.memberId))
    throw new Error('This member is outside your reporting scope.');
  const task = await getTask(input.taskId);
  if (!task || !taskAssigneeIds(task).includes(input.memberId))
    throw new Error('This task assignment changed. Reload the member.');
  if (!['urgent', 'high', 'normal', 'low'].includes(input.priority))
    throw new Error('Invalid priority.');
  if (input.endAt && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input.endAt))
    throw new Error('Choose a valid deadline.');
  if (
    input.endAt &&
    (!parseDateTimeInput(input.endAt) ||
      toDateTimeInput(parseDateTimeInput(input.endAt)) !== input.endAt)
  )
    throw new Error('Choose a valid deadline.');
  let assigneeIds: string[] | undefined;
  if (input.replacementId) {
    if (!roster.some((member) => String(member._id) === input.replacementId))
      throw new Error('Choose a member in your reporting scope.');
    if (
      !task.assigneeIds.map(String).includes(input.memberId) ||
      task.subtasks.some((subtask) => String(subtask.assigneeId) === input.memberId)
    )
      throw new Error('Reassign this member’s delegated subtasks from task details first.');
    assigneeIds = [
      ...new Set(
        task.assigneeIds
          .map(String)
          .map((id) => (id === input.memberId ? input.replacementId! : id)),
      ),
    ];
  }
  await patchTask(input.taskId, { priority: input.priority, endAt: input.endAt, assigneeIds });
}
