import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { clearDatabase, connectForTests, disconnectFromTests } from '../setup';
import { runWithContext } from '@/lib/tenant-context';
import { TenantModel } from '@coex/shared/core/models/tenant.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import { TeamModel } from '@coex/shared/core/models/team.model';
import { SpaceModel } from '@coex/shared/tasks/models/space.model';
import { TaskModel } from '@coex/shared/tasks/models/task.model';
import { DailyCommitmentModel } from '@coex/shared/tasks/models/daily-commitment.model';
import { StaffNotificationModel } from '@coex/shared/core/models/staff-notification.model';
import { EmailSettingsModel } from '@coex/shared/core/models/email-settings.model';
import { EmailOutboxModel } from '@coex/shared/core/models/email-outbox.model';
import { officeDate, nextOfficeDate, officeInstant } from '@coex/shared/tasks/office-day';
import {
  manageTeamTask,
  addCommitment,
  assignSelfAndCommit,
  changeCommitment,
  commitAssignedToday,
  loadDailyCommitments,
  reportingMembers,
  saveTodayView,
} from '@/modules/tasks/services/daily-commitment.service';
import { alertMentioned } from '@/modules/core/services/mention.service';
import {
  listStaffNotifications,
  markStaffNotificationsRead,
} from '@/modules/core/services/staff-notification.service';
import { patchTask } from '@/modules/tasks/services/task.service';

const tenantId = new Types.ObjectId(),
  otherTenant = new Types.ObjectId();
const leader = new Types.ObjectId(),
  member = new Types.ObjectId(),
  empty = new Types.ObjectId(),
  outsider = new Types.ObjectId();
const spaceId = new Types.ObjectId(),
  taskId = new Types.ObjectId();
const as = <T>(id: Types.ObjectId, work: () => Promise<T>) =>
  runWithContext({ tenantId, userId: id, isPlatformAdmin: false }, work);
beforeAll(() => connectForTests('daily_commitments'));
afterAll(disconnectFromTests);
beforeEach(async () => {
  await clearDatabase();
  await TenantModel.create([
    { _id: tenantId, name: 'QA', slug: 'qa' },
    { _id: otherTenant, name: 'Other', slug: 'other' },
  ]);
  await UserModel.create(
    [leader, member, empty, outsider].map((id, i) => ({
      _id: id,
      tenantId,
      name: ['Leader', 'Member', 'Empty member', 'Outsider'][i],
      email: `person${i}@example.test`,
      role: 'agent' as const,
      status: 'active' as const,
      passwordHash: 'x',
    })),
  );
  const team = await TeamModel.create({
    tenantId,
    name: 'Delivery',
    nameKey: 'delivery',
    status: 'active' as const,
    managerIds: [leader],
    memberIds: [member, empty],
  });
  await SpaceModel.create({
    _id: spaceId,
    tenantId,
    name: 'Delivery',
    teamIds: [team._id],
    statuses: [{ name: 'To do' }, { name: 'Done', isClosed: true }],
  });
  await TaskModel.create({
    _id: taskId,
    tenantId,
    spaceId,
    number: 'QA-1',
    title: 'Shared work',
    status: 'To do',
    assigneeIds: [member, empty],
  });
  await EmailSettingsModel.create({
    tenantId,
    outbound: { enabled: true, fromAddress: 'qa@example.test' },
    staff: { taskAssigned: false, mentioned: false },
  });
});

it('includes every reporting member, excludes outsiders and other tenants', async () => {
  const members = await as(leader, reportingMembers);
  expect(members.map((p) => p.name)).toEqual(['Empty member', 'Member']);
  const data = await as(leader, () => loadDailyCommitments());
  expect(data.people).toHaveLength(2);
  expect(data.people.every((p) => p.total === 0)).toBe(true);
  expect(await as(outsider, reportingMembers)).toEqual([]);
  await expect(as(leader, () => addCommitment(String(taskId), String(outsider)))).rejects.toThrow();
});

it('tracks individual completion and retains removed commitments in the total', async () => {
  await as(member, () => addCommitment(String(taskId), String(member)));
  await as(empty, () => addCommitment(String(taskId), String(empty)));
  const first = await DailyCommitmentModel.findOne({ userId: member });
  await as(member, () =>
    changeCommitment({ id: String(first!._id), revision: 0, action: 'complete' }),
  );
  await TaskModel.updateOne({ _id: taskId }, { $set: { isClosed: true } });
  let data = await as(leader, () => loadDailyCommitments());
  expect(data.people.find((p) => p.id === String(member))!.completed).toBe(1);
  expect(data.people.find((p) => p.id === String(empty))!.completed).toBe(0);
  await as(member, () =>
    changeCommitment({ id: String(first!._id), revision: 1, action: 'remove' }),
  );
  data = await as(leader, () => loadDailyCommitments());
  expect(data.people.find((p) => p.id === String(member))).toMatchObject({
    total: 1,
    completed: 0,
  });
});

it('keeps a requested move today until approved, records both dates, and rejects stale reviews', async () => {
  await as(member, () => addCommitment(String(taskId), String(member)));
  let row = (await DailyCommitmentModel.findOne({ userId: member }))!;
  const date = nextOfficeDate(officeDate());
  await as(member, () =>
    changeCommitment({
      id: String(row._id),
      revision: 0,
      action: 'request',
      date,
      reason: 'Waiting on access',
    }),
  );
  row = (await DailyCommitmentModel.findById(row._id))!;
  expect(row.requestStatus).toBe('pending');
  expect(row.movedTo).toBeNull();
  await expect(
    as(outsider, () =>
      changeCommitment({ id: String(row._id), revision: row.revision, action: 'accept' }),
    ),
  ).rejects.toThrow();
  await as(leader, () =>
    changeCommitment({ id: String(row._id), revision: row.revision, action: 'accept' }),
  );
  expect(await DailyCommitmentModel.countDocuments({ userId: member })).toBe(2);
  expect((await DailyCommitmentModel.findById(row._id))!.movedTo).toBe(date);
  await expect(
    as(leader, () =>
      changeCommitment({ id: String(row._id), revision: row.revision, action: 'accept' }),
    ),
  ).rejects.toThrow('already been reviewed');
  expect(await StaffNotificationModel.countDocuments({ userId: member, title: /accepted/ })).toBe(
    1,
  );
});

it('delivers blocker and self-assignment notifications to the member and leader through the outbox', async () => {
  await TaskModel.updateOne({ _id: taskId }, { $set: { assigneeIds: [] } });
  await as(member, () => assignSelfAndCommit(String(taskId)));
  expect(
    await StaffNotificationModel.countDocuments({ userId: member, title: /Assigned to you/ }),
  ).toBe(1);
  expect(
    await StaffNotificationModel.countDocuments({ userId: leader, title: /Self-assignment/ }),
  ).toBe(1);
  expect(
    await EmailOutboxModel.countDocuments({ kind: 'task_assigned', to: 'person1@example.test' }),
  ).toBe(1);
  const row = (await DailyCommitmentModel.findOne({ userId: member }))!;
  await as(member, () =>
    changeCommitment({
      id: String(row._id),
      revision: row.revision,
      action: 'block',
      reason: 'Need credentials',
    }),
  );
  expect(
    await EmailOutboxModel.countDocuments({
      to: 'person0@example.test',
      subject: /Blocker flagged/,
    }),
  ).toBe(1);
});

it('automatically includes assignments due today and leaves future deadlines unchanged', async () => {
  const due = officeInstant(officeDate(), 17, 0, 0);
  await as(leader, () => patchTask(String(taskId), { endAt: due.toISOString() }));
  await as(leader, () => commitAssignedToday(String(taskId)));
  expect(await DailyCommitmentModel.countDocuments({ taskId })).toBe(2);
  expect((await TaskModel.findById(taskId))!.endAt).toEqual(due);
});

it('sends mentions once per selected person, supports self-mentions and keeps inbox ownership private', async () => {
  const input = {
    body: '@Member please check',
    chosenIds: [String(member), String(member)],
    candidates: [{ id: String(member), name: 'Member' }],
    subject: 'Mention test',
    where: 'QA-1',
    link: `https://example.test/tasks/${taskId}`,
    authorName: 'Member',
  };
  await as(member, () => alertMentioned(input));
  expect(await EmailOutboxModel.countDocuments({ kind: 'mentioned' })).toBe(1);
  const notifications = await as(member, listStaffNotifications);
  expect(notifications).toHaveLength(1);
  await as(outsider, () => markStaffNotificationsRead([notifications[0].id]));
  expect((await StaffNotificationModel.findById(notifications[0].id))!.readAt).toBeNull();
  await as(member, () => markStaffNotificationsRead([notifications[0].id]));
  expect((await StaffNotificationModel.findById(notifications[0].id))!.readAt).not.toBeNull();
  await as(member, () => alertMentioned({ ...input, chosenIds: [] }));
  expect(await EmailOutboxModel.countDocuments({ kind: 'mentioned' })).toBe(1);
});

it('does not disclose task notifications after project access is withdrawn', async () => {
  await as(member, () =>
    alertMentioned({
      body: '@Member check',
      chosenIds: [String(member)],
      candidates: [{ id: String(member), name: 'Member' }],
      subject: 'Private detail',
      where: 'task',
      link: `https://example.test/tasks/${taskId}`,
      authorName: 'Leader',
    }),
  );
  expect(await as(member, listStaffNotifications)).toHaveLength(1);
  await TeamModel.updateMany({ tenantId }, { $set: { memberIds: [] } });
  expect(await as(member, listStaffNotifications)).toHaveLength(0);
});

it('rejects past and invalid date requests and prevents stale changes', async () => {
  await as(member, () => addCommitment(String(taskId), String(member)));
  const row = (await DailyCommitmentModel.findOne({ userId: member }))!;
  await expect(
    as(member, () =>
      changeCommitment({
        id: String(row._id),
        revision: 0,
        action: 'request',
        reason: 'Wait',
        date: officeDate(),
      }),
    ),
  ).rejects.toThrow('future day');
  await as(member, () =>
    changeCommitment({ id: String(row._id), revision: 0, action: 'block', reason: 'Blocked' }),
  );
  await expect(
    as(member, () => changeCommitment({ id: String(row._id), revision: 0, action: 'remove' })),
  ).rejects.toThrow('Refresh');
  expect((await DailyCommitmentModel.findById(row._id))!.removedAt).toBeNull();
});

it('keeps unanswered requests visible after the original day passes without inflating today', async () => {
  await DailyCommitmentModel.create({
    tenantId,
    userId: member,
    taskId,
    addedById: member,
    workDate: '2026-01-01',
    requestStatus: 'pending',
    requestedDate: nextOfficeDate(officeDate()),
    requestReason: 'Waiting',
  });
  const data = await as(leader, () => loadDailyCommitments());
  expect(data.pendingEarlier).toHaveLength(1);
  expect(data.people.find((p) => p.id === String(member))!.total).toBe(0);
});

it('saves each user’s chosen view on their own account without a forced default', async () => {
  expect((await as(leader, () => loadDailyCommitments())).viewPreference).toBeNull();
  await as(leader, () => saveTodayView('list'));
  expect((await as(leader, () => loadDailyCommitments())).viewPreference).toBe('list');
  expect((await as(member, () => loadDailyCommitments(true))).viewPreference).toBeNull();
  await as(member, () => saveTodayView('cards'));
  expect((await as(member, () => loadDailyCommitments(true))).viewPreference).toBe('cards');
  expect((await as(leader, () => loadDailyCommitments())).viewPreference).toBe('list');
});

it('merges recorded work without changing commitment ratios and keeps unplanned work separate', async () => {
  const { TimeEntryModel } = await import('@coex/shared/time/models/time-entry.model');
  const { startOfDay } = await import('@coex/shared/time/week');
  await UserModel.updateOne(
    { _id: leader },
    { $set: { permissionGrants: ['timesheet.read.all'] } },
  );
  await as(member, () => addCommitment(String(taskId), String(member)));
  const additional = await TaskModel.create({
    tenantId,
    spaceId,
    number: 'QA-2',
    title: 'Urgent unplanned work',
    status: 'To do',
    assigneeIds: [member],
  });
  await TimeEntryModel.create([
    { tenantId, userId: member, taskId, workDate: startOfDay(new Date(officeDate())), minutes: 30 },
    { tenantId, userId: member, taskId, workDate: startOfDay(new Date(officeDate())), minutes: 15 },
    {
      tenantId,
      userId: member,
      taskId: additional._id,
      workDate: startOfDay(new Date(officeDate())),
      minutes: 120,
    },
    {
      tenantId,
      userId: outsider,
      taskId,
      workDate: startOfDay(new Date(officeDate())),
      minutes: 999,
    },
  ]);
  const data = await as(leader, () => loadDailyCommitments());
  const person = data.people.find((p) => p.id === String(member))!;
  expect(data.activityAvailable).toBe(true);
  expect(person).toMatchObject({ total: 1, completed: 0 });
  expect(person.recordedWork).toHaveLength(2);
  expect(person.recordedWork!.find((r) => r.itemId === String(taskId))!.minutes).toBe(45);
  const entries = await TimeEntryModel.find({ tenantId, userId: member, taskId }).lean();
  const lastRecorded = entries
    .map((entry) => entry.updatedAt.toISOString())
    .sort()
    .at(-1);
  expect(person.recordedWork!.find((r) => r.itemId === String(taskId))!.lastRecordedAt).toBe(
    lastRecorded,
  );
  expect(person.recordedWork!.find((r) => r.itemId === String(additional._id))!.minutes).toBe(120);
  expect(data.people.find((p) => p.id === String(empty))!.recordedWork).toEqual([]);
  expect(data.people.some((p) => p.id === String(outsider))).toBe(false);
});

it('does not expose team time without permission or private task time with permission', async () => {
  const { TimeEntryModel } = await import('@coex/shared/time/models/time-entry.model');
  const { startOfDay } = await import('@coex/shared/time/week');
  await TimeEntryModel.create({
    tenantId,
    userId: member,
    taskId,
    workDate: startOfDay(new Date(officeDate())),
    minutes: 90,
  });
  expect((await as(leader, () => loadDailyCommitments())).activityAvailable).toBe(false);
  expect(
    (await as(leader, () => loadDailyCommitments())).people.every((p) => p.recordedWork === null),
  ).toBe(true);
  await UserModel.updateOne(
    { _id: leader },
    { $set: { permissionGrants: ['timesheet.read.all'] } },
  );
  await SpaceModel.updateOne({ _id: spaceId }, { $set: { memberIds: [member] } });
  const data = await as(leader, () => loadDailyCommitments());
  expect(data.people.find((p) => p.id === String(member))!.recordedWork).toEqual([]);
  const own = await as(member, () => loadDailyCommitments(true));
  expect(own.people[0].recordedWork![0].minutes).toBe(90);
});

it('shows current-day running timers and never treats yesterday’s entries as today’s work', async () => {
  const { TimeEntryModel } = await import('@coex/shared/time/models/time-entry.model');
  const { startOfDay } = await import('@coex/shared/time/week');
  await UserModel.updateOne(
    { _id: leader },
    { $set: { permissionGrants: ['timesheet.read.all'] } },
  );
  const startedAt = new Date(Date.now() - 10 * 60_000);
  const yesterday = new Date(officeDate());
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  await TimeEntryModel.create([
    {
      tenantId,
      userId: member,
      taskId,
      workDate: startOfDay(new Date(officeDate())),
      source: 'timer',
      running: true,
      startedAt,
    },
    { tenantId, userId: member, taskId, workDate: startOfDay(yesterday), minutes: 999 },
  ]);
  const work = (await as(leader, () => loadDailyCommitments())).people.find(
    (p) => p.id === String(member),
  )!.recordedWork!;
  expect(work).toHaveLength(1);
  expect(work[0]).toMatchObject({ running: true, lastRecordedAt: startedAt.toISOString() });
  expect(work[0].minutes).toBeLessThan(12);
});

it('requires ticket access before including support work and respects disabled ticket modules', async () => {
  const { TimeEntryModel } = await import('@coex/shared/time/models/time-entry.model');
  const { TicketModel } = await import('@coex/shared/tickets/models/ticket.model');
  const { startOfDay } = await import('@coex/shared/time/week');
  const ticket = await TicketModel.create({
    tenantId,
    number: 'SUPPORT-1',
    subject: 'Customer incident',
    queueId: new Types.ObjectId(),
    assigneeId: member,
  });
  await TimeEntryModel.create({
    tenantId,
    userId: member,
    ticketId: ticket._id,
    workDate: startOfDay(new Date(officeDate())),
    minutes: 60,
  });
  await UserModel.updateOne(
    { _id: leader },
    { $set: { permissionGrants: ['timesheet.read.all'] } },
  );
  expect(
    (await as(leader, () => loadDailyCommitments())).people.find((p) => p.id === String(member))!
      .recordedWork,
  ).toEqual([]);
  await UserModel.updateOne(
    { _id: leader },
    { $set: { permissionGrants: ['timesheet.read.all', 'ticket.read.all'] } },
  );
  const data = await as(leader, () => loadDailyCommitments());
  expect(data.people.find((p) => p.id === String(member))!.recordedWork![0]).toMatchObject({
    kind: 'ticket',
    title: 'Customer incident',
    minutes: 60,
  });
  await TenantModel.updateOne({ _id: tenantId }, { $set: { 'modules.tickets': false } });
  expect(
    (await as(leader, () => loadDailyCommitments())).people.find((p) => p.id === String(member))!
      .recordedWork,
  ).toEqual([]);
});

it('adopts existing desk selections once without notifications, ownership changes or deadline changes', async () => {
  const { DeskEntryModel } = await import('@coex/shared/tasks/models/desk-entry.model');
  const { adoptLegacyDeskSelections } = await import('../../scripts/migrate-daily-commitments');
  await DeskEntryModel.create({ tenantId, userId: member, taskId });
  const before = (await TaskModel.findById(taskId))!.toObject();
  expect((await adoptLegacyDeskSelections(false, officeDate())).eligible).toBe(1);
  expect(await DailyCommitmentModel.countDocuments()).toBe(0);
  expect((await adoptLegacyDeskSelections(true, officeDate())).created).toBe(1);
  expect((await adoptLegacyDeskSelections(true, officeDate())).created).toBe(0);
  expect(await DeskEntryModel.countDocuments()).toBe(1);
  expect(await StaffNotificationModel.countDocuments()).toBe(0);
  expect(await EmailOutboxModel.countDocuments()).toBe(0);
  const after = (await TaskModel.findById(taskId))!.toObject();
  expect(after.assigneeIds).toEqual(before.assigneeIds);
  expect(after.endAt).toEqual(before.endAt);
});

it('merges overlapping My Focus and My Desk selections without losing their original records', async () => {
  const { DeskEntryModel } = await import('@coex/shared/tasks/models/desk-entry.model');
  const { DeskFocusModel } = await import('@coex/shared/tasks/models/desk-focus.model');
  const { adoptLegacyDeskSelections } = await import('../../scripts/migrate-daily-commitments');
  await DeskEntryModel.create({ tenantId, userId: member, taskId });
  await DeskFocusModel.create({ tenantId, userId: member, kind: 'task', itemId: taskId });
  const dry = await adoptLegacyDeskSelections(false, officeDate());
  expect(dry).toMatchObject({
    selected: 2,
    uniqueSelections: 1,
    duplicateSelections: 1,
    eligible: 1,
    created: 0,
  });
  expect(await DailyCommitmentModel.countDocuments()).toBe(0);
  expect((await adoptLegacyDeskSelections(true, officeDate())).created).toBe(1);
  const row = await DailyCommitmentModel.findOne({ tenantId, userId: member, taskId });
  expect(row!.history[0].action).toContain('My Desk and My Focus');
  expect((await adoptLegacyDeskSelections(true, officeDate())).created).toBe(0);
  expect(await DeskFocusModel.countDocuments()).toBe(1);
  expect(await DeskEntryModel.countDocuments()).toBe(1);
  expect(await StaffNotificationModel.countDocuments()).toBe(0);
  expect(await EmailOutboxModel.countDocuments()).toBe(0);
});

it('adopts focus-only tasks and reports projects and unassigned selections for migration review', async () => {
  const { DeskFocusModel } = await import('@coex/shared/tasks/models/desk-focus.model');
  const { adoptLegacyDeskSelections } = await import('../../scripts/migrate-daily-commitments');
  await DeskFocusModel.create([
    { tenantId, userId: member, kind: 'task', itemId: taskId },
    { tenantId, userId: leader, kind: 'task', itemId: taskId },
    { tenantId, userId: leader, kind: 'project', itemId: spaceId },
  ]);
  const result = await adoptLegacyDeskSelections(true, officeDate());
  expect(result).toMatchObject({
    created: 1,
    skipped: 1,
    review: { focusedProjects: 1, unassignedTasks: 1 },
  });
  expect(await DailyCommitmentModel.countDocuments()).toBe(1);
  expect(await DeskFocusModel.countDocuments()).toBe(3);
  expect((await TaskModel.findById(taskId))!.assigneeIds.map(String)).not.toContain(String(leader));
  expect(await StaffNotificationModel.countDocuments()).toBe(0);
  expect(await EmailOutboxModel.countDocuments()).toBe(0);
});

it('exposes scoped overdue and review work even without daily commitments', async () => {
  await TaskModel.updateOne(
    { _id: taskId },
    {
      $set: {
        endAt: officeInstant('2020-01-01', 17, 0, 0),
        review: {
          reviewerId: leader,
          requestedBy: member,
          requestId: 'review-1',
          requestedAt: new Date(),
          reviewedAt: null,
        },
      },
    },
  );
  const data = await as(leader, () => loadDailyCommitments());
  const row = data.people.find((person) => person.id === String(member))!;
  expect(row.total).toBe(0);
  expect(row.managementTasks).toEqual([
    expect.objectContaining({
      id: String(taskId),
      overdue: true,
      reviewPending: true,
      canReview: true,
    }),
  ]);
  await TaskModel.updateOne({ _id: taskId }, { $set: { 'review.reviewedAt': new Date() } });
  expect(
    (await as(leader, () => loadDailyCommitments())).people[0].managementTasks[0].reviewPending,
  ).toBe(false);
});

it('limits drawer edits to reporting members and preserves other assignees and commitment history', async () => {
  await as(leader, () => addCommitment(String(taskId), String(member)));
  const input = {
    taskId: String(taskId),
    memberId: String(member),
    priority: 'high' as const,
    endAt: null,
  };
  await expect(as(outsider, () => manageTeamTask(input))).rejects.toThrow('reporting scope');
  await expect(
    as(leader, () => manageTeamTask({ ...input, replacementId: String(outsider) })),
  ).rejects.toThrow('reporting scope');
  await as(leader, () => manageTeamTask({ ...input, replacementId: String(empty) }));
  const task = await TaskModel.findById(taskId).lean();
  expect(task!.assigneeIds.map(String)).toEqual([String(empty)]);
  expect(task!.priority).toBe('high');
  expect(await DailyCommitmentModel.countDocuments({ userId: member, taskId })).toBe(1);
  await expect(as(leader, () => manageTeamTask(input))).rejects.toThrow('assignment changed');
});

it('rejects management edits after permission or private project access changes', async () => {
  const input = {
    taskId: String(taskId),
    memberId: String(member),
    priority: 'urgent' as const,
    endAt: null,
  };
  await UserModel.updateOne({ _id: leader }, { $set: { permissionDenials: ['task.manage'] } });
  await expect(as(leader, () => manageTeamTask(input))).rejects.toThrow('management access');
  await UserModel.updateOne({ _id: leader }, { $set: { permissionDenials: [] } });
  await SpaceModel.updateOne({ _id: spaceId }, { $set: { memberIds: [member] } });
  // Use the same private-space fields as the application's assignment service.
  const data = await as(leader, () => loadDailyCommitments());
  expect(data.people.every((person) => person.managementTasks.length === 0)).toBe(true);
  await expect(as(leader, () => manageTeamTask(input))).rejects.toThrow('assignment changed');
});

it('lets only the scoped leader resolve a current blocker with a retained resolution note', async () => {
  await as(member, () => addCommitment(String(taskId), String(member)));
  const row = await DailyCommitmentModel.findOne({ userId: member, taskId });
  await as(member, () =>
    changeCommitment({
      id: String(row!._id),
      revision: 0,
      action: 'block',
      reason: 'API access missing',
    }),
  );
  const input = {
    id: String(row!._id),
    revision: 1,
    action: 'resolve' as const,
    reason: 'Access supplied',
  };
  await expect(as(outsider, () => changeCommitment(input))).rejects.toThrow('no longer available');
  await expect(as(member, () => changeCommitment(input))).rejects.toThrow('cannot change');
  await expect(as(leader, () => changeCommitment({ ...input, reason: '' }))).rejects.toThrow(
    'resolution note',
  );
  await as(leader, () => changeCommitment(input));
  const saved = await DailyCommitmentModel.findById(row!._id).lean();
  expect(saved!.blocker).toBe('');
  expect(saved!.history.at(-1)).toMatchObject({
    action: 'resolve',
    actorId: leader,
    detail: 'Blocker: API access missing · Access supplied',
  });
  expect(saved!.completedAt).toBeNull();
  await expect(as(leader, () => changeCommitment(input))).rejects.toThrow('no longer open');
});

it('rejects impossible deadlines without changing the task', async () => {
  await expect(
    as(leader, () =>
      manageTeamTask({
        taskId: String(taskId),
        memberId: String(member),
        priority: 'urgent',
        endAt: '2026-02-31T12:00',
      }),
    ),
  ).rejects.toThrow('valid deadline');
  expect((await TaskModel.findById(taskId))!.priority).not.toBe('urgent');
});

it('keeps delegated subtask ownership intact when drawer reassignment is refused', async () => {
  await TaskModel.updateOne(
    { _id: taskId },
    { $set: { assigneeIds: [empty], subtasks: [{ title: 'Delegated step', assigneeId: member }] } },
  );
  await expect(
    as(leader, () =>
      manageTeamTask({
        taskId: String(taskId),
        memberId: String(member),
        replacementId: String(empty),
        priority: 'normal',
        endAt: null,
      }),
    ),
  ).rejects.toThrow('delegated subtasks');
  const task = await TaskModel.findById(taskId).lean();
  expect(task!.assigneeIds.map(String)).toEqual([String(empty)]);
  expect(String(task!.subtasks[0].assigneeId)).toBe(String(member));
});
