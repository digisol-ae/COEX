import { myConnectedWork } from '@/modules/tasks/services/connected-work.service';
import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { clearDatabase, connectForTests, disconnectFromTests, createTestTenants } from '../setup';
import { UserModel } from '@coex/shared/core/models/user.model';
import { TeamModel } from '@coex/shared/core/models/team.model';
import { SpaceModel } from '@coex/shared/tasks/models/space.model';
import { FolderModel } from '@coex/shared/tasks/models/folder.model';
import { TaskModel } from '@coex/shared/tasks/models/task.model';
import { runWithContext } from '@/lib/tenant-context';
import { saveTeam } from '@/modules/core/services/team.service';
import {
  assignProjectTeams,
  projectTeamChoices,
} from '@/modules/tasks/services/project-team.service';
import { canOpenSpace, visibleSpaceIds, createSpace } from '@/modules/tasks/services/space.service';
import {
  getTask,
  listTasks,
  moveTask,
  addSubtask,
  archiveTask,
  createTask,
} from '@/modules/tasks/services/task.service';
import { listFolders } from '@/modules/tasks/services/folder.service';
import { loadDashboard } from '@/modules/tasks/services/dashboard.service';
import {
  requestTeamReview,
  completeTeamReview,
  teamReviewOptions,
} from '@/modules/tasks/services/team-review.service';
import { myTaskReviewApprovals } from '@/modules/core/services/request-center.service';
const tenantId = new Types.ObjectId(),
  foreignTenant = new Types.ObjectId();
const admin = new Types.ObjectId(),
  employee = new Types.ObjectId(),
  manager = new Types.ObjectId(),
  backup = new Types.ObjectId(),
  outsider = new Types.ObjectId(),
  foreignAdmin = new Types.ObjectId();
const within = <T>(userId: Types.ObjectId, fn: () => Promise<T>, workspace = tenantId) =>
  runWithContext({ tenantId: workspace, userId, isPlatformAdmin: false }, fn);
let teamId: string, otherTeam: string, project: string, otherProject: string, taskId: string;
const teamInput = () => ({
  name: 'Support',
  status: 'active' as const,
  memberIds: [String(employee), String(backup)],
  captainIds: [String(backup)],
  managerIds: [String(manager), String(backup)],
  primaryManagerId: String(manager),
  backupManagerId: String(backup),
});
beforeAll(() => connectForTests('team_work_scope'));
afterAll(disconnectFromTests);
beforeEach(async () => {
  await clearDatabase();
  await createTestTenants(tenantId, foreignTenant);
  await UserModel.create([
    { _id: admin, tenantId, name: 'Admin', email: 'admin@scope.test', role: 'tenant_admin' },
    { _id: employee, tenantId, name: 'Employee', email: 'employee@scope.test', role: 'agent' },
    { _id: manager, tenantId, name: 'Primary', email: 'manager@scope.test', role: 'agent' },
    { _id: backup, tenantId, name: 'Backup', email: 'backup@scope.test', role: 'agent' },
    { _id: outsider, tenantId, name: 'Other team', email: 'other@scope.test', role: 'agent' },
    {
      _id: foreignAdmin,
      tenantId: foreignTenant,
      name: 'Foreign',
      email: 'foreign@scope.test',
      role: 'tenant_admin',
    },
  ]);
  teamId = await within(admin, () => saveTeam(teamInput()));
  otherTeam = await within(admin, () =>
    saveTeam({
      name: 'Delivery',
      status: 'active',
      memberIds: [String(outsider)],
      captainIds: [String(outsider)],
      managerIds: [String(outsider)],
      primaryManagerId: String(outsider),
    }),
  );
  const spaces = await SpaceModel.create([
    { tenantId, name: 'Support work' },
    { tenantId, name: 'Delivery work' },
  ]);
  project = String(spaces[0]._id);
  otherProject = String(spaces[1]._id);
  await within(admin, () => assignProjectTeams(project, 0, [teamId]));
  await within(admin, () => assignProjectTeams(otherProject, 0, [otherTeam]));
  const tasks = await TaskModel.create([
    {
      tenantId,
      spaceId: project,
      number: 'S-1',
      title: 'Support task',
      status: 'To do',
      assigneeIds: [employee],
    },
    {
      tenantId,
      spaceId: otherProject,
      number: 'D-1',
      title: 'Delivery task',
      status: 'To do',
      assigneeIds: [outsider],
    },
  ]);
  taskId = String(tasks[0]._id);
});
it('enforces the same team boundaries on project IDs, task lists, direct records and folders', async () => {
  expect(await within(manager, () => canOpenSpace(project))).toBe(true);
  expect(await within(manager, () => canOpenSpace(otherProject))).toBe(false);
  expect((await within(manager, visibleSpaceIds))?.map(String)).toEqual([project]);
  expect((await within(manager, () => listTasks())).map((task) => task.number)).toEqual(['S-1']);
  const hidden = await TaskModel.findOne({ number: 'D-1' });
  expect(await within(manager, () => getTask(String(hidden!._id)))).toBeNull();
  await FolderModel.create({ tenantId, spaceId: otherProject, name: 'Hidden folder' });
  expect(await within(manager, () => listFolders())).toHaveLength(0);
  expect(await within(outsider, () => canOpenSpace(project))).toBe(false);
});
it('preserves private project and folder gates even for team managers', async () => {
  await SpaceModel.updateOne({ _id: project }, { $set: { memberIds: [employee] } });
  expect(await within(manager, () => getTask(taskId))).toBeNull();
  await SpaceModel.updateOne({ _id: project }, { $set: { memberIds: [] } });
  const folder = await FolderModel.create({
    tenantId,
    spaceId: project,
    name: 'Confidential',
    memberIds: [employee],
  });
  await TaskModel.updateOne({ _id: taskId }, { $set: { folderId: folder._id } });
  expect(await within(manager, () => getTask(taskId))).toBeNull();
  expect((await within(manager, () => loadDashboard({}))).tiles.open).toBe(0);
});
it('scopes dashboard totals to led work without exposing other teams', async () => {
  const dashboard = await within(manager, () => loadDashboard({}));
  expect(dashboard.tiles.open).toBe(1);
  expect(dashboard.bySpace.map((row) => row.id)).toEqual([project]);
  expect(dashboard.byAssignee.map((row) => row.id)).toEqual([String(employee)]);
});
it('routes one request to the primary and lets them complete it without global task-read permission', async () => {
  await within(employee, () => requestTeamReview(taskId, teamId));
  const task = (await TaskModel.findById(taskId))!;
  expect(String(task.review?.reviewerId)).toBe(String(manager));
  expect(task.review?.route).toBe('primary');
  expect((await within(manager, myTaskReviewApprovals)).map((task) => String(task._id))).toEqual([
    taskId,
  ]);
  expect(await within(backup, myTaskReviewApprovals)).toHaveLength(0);
  await within(manager, () => completeTeamReview(taskId, task.review!.requestId!));
  expect((await TaskModel.findById(taskId))?.review?.reviewedAt).toBeTruthy();
  await expect(
    within(manager, () => completeTeamReview(taskId, task.review!.requestId!)),
  ).rejects.toThrow('awaiting');
});
it('uses a configured backup for a manager’s own request and prevents self approval', async () => {
  await within(manager, () => requestTeamReview(taskId, teamId));
  const task = (await TaskModel.findById(taskId))!;
  expect(String(task.review?.reviewerId)).toBe(String(backup));
  expect(task.review?.route).toBe('backup');
  await expect(
    within(manager, () => completeTeamReview(taskId, task.review!.requestId!)),
  ).rejects.toThrow('awaiting');
  await within(backup, () => completeTeamReview(taskId, task.review!.requestId!));
});
it('uses backup when primary is unavailable and refuses when neither has private record access', async () => {
  await UserModel.updateOne({ _id: manager }, { $set: { status: 'suspended' } });
  expect((await within(employee, () => teamReviewOptions(taskId)))[0].reviewer).toBe(
    'Backup (backup)',
  );
  await SpaceModel.updateOne({ _id: project }, { $set: { memberIds: [employee] } });
  await expect(within(employee, () => requestTeamReview(taskId, teamId))).rejects.toThrow(
    'No independent',
  );
  expect((await TaskModel.findById(taskId))?.review?.reviewerId).toBeNull();
});
it('revalidates changed policy and refreshes one pending request with a new token', async () => {
  await within(employee, () => requestTeamReview(taskId, teamId));
  const old = (await TaskModel.findById(taskId))!.review!;
  await within(admin, () =>
    saveTeam({
      ...teamInput(),
      id: teamId,
      revision: 0,
      primaryManagerId: String(backup),
      backupManagerId: String(manager),
    }),
  );
  await expect(within(manager, () => completeTeamReview(taskId, old.requestId!))).rejects.toThrow(
    'policy changed',
  );
  await within(employee, () => requestTeamReview(taskId, teamId, old.requestId!));
  const revised = (await TaskModel.findById(taskId))!.review!;
  expect(String(revised.reviewerId)).toBe(String(backup));
  expect(revised.requestId).not.toBe(old.requestId);
  await expect(within(manager, () => completeTeamReview(taskId, old.requestId!))).rejects.toThrow(
    'awaiting',
  );
});
it('invalidates reviews when the task content changes and prevents duplicate decisions', async () => {
  await within(employee, () => requestTeamReview(taskId, teamId));
  let review = (await TaskModel.findById(taskId))!.review!;
  await TaskModel.updateOne({ _id: taskId }, { $set: { description: 'Changed scope' } });
  await expect(
    within(manager, () => completeTeamReview(taskId, review.requestId!)),
  ).rejects.toThrow('task changed');
  await within(employee, () => requestTeamReview(taskId, teamId, review.requestId!));
  review = (await TaskModel.findById(taskId))!.review!;
  const results = await Promise.allSettled([
    within(manager, () => completeTeamReview(taskId, review.requestId!)),
    within(manager, () => completeTeamReview(taskId, review.requestId!)),
  ]);
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
});
it('revokes team work visibility after transfer, archive or expiry', async () => {
  await within(admin, () =>
    saveTeam({
      ...teamInput(),
      id: teamId,
      revision: 0,
      managerIds: [String(backup)],
      primaryManagerId: String(backup),
      backupManagerId: '',
    }),
  );
  expect(await within(manager, () => canOpenSpace(project))).toBe(false);
  await TeamModel.updateOne({ _id: teamId }, { $set: { endDate: '2020-01-01' } });
  expect(await within(employee, () => canOpenSpace(project))).toBe(false);
});
it('rejects foreign teams, foreign workspace writes, ordinary leader scope edits and stale project edits', async () => {
  await expect(within(manager, () => assignProjectTeams(project, 1, [otherTeam]))).rejects.toThrow(
    'administrator',
  );
  await expect(
    within(foreignAdmin, () => assignProjectTeams(project, 1, [teamId]), foreignTenant),
  ).rejects.toThrow('changed');
  await expect(
    within(admin, () => assignProjectTeams(project, 1, [String(new Types.ObjectId())])),
  ).rejects.toThrow('active teams');
  await expect(within(admin, () => assignProjectTeams(project, 0, [teamId]))).rejects.toThrow(
    'changed',
  );
  await expect(within(employee, () => requestTeamReview(taskId, otherTeam))).rejects.toThrow(
    'scope',
  );
});
it('retains existing visibility for projects not yet assigned to teams', async () => {
  const legacy = await SpaceModel.create({ tenantId, name: 'Existing open project' });
  expect(await within(outsider, () => canOpenSpace(String(legacy._id)))).toBe(true);
  expect(await within(admin, () => canOpenSpace(otherProject))).toBe(true);
});
it('provides tenant-scoped settings choices only to authorized administrators', async () => {
  const { TeamModel } = await import('@coex/shared/core/models/team.model');
  await TeamModel.create({
    tenantId: foreignTenant,
    name: 'Foreign team',
    nameKey: 'foreign',
    status: 'active',
  });
  const choices = await within(admin, () => projectTeamChoices(project));
  expect(choices.map((team) => team.name).sort()).toEqual(['Delivery', 'Support']);
  expect(Object.keys(choices[0]).sort()).toEqual(['expired', 'id', 'name', 'status']);
  await expect(within(manager, () => projectTeamChoices(project))).rejects.toThrow('administrator');
  await expect(
    within(foreignAdmin, () => projectTeamChoices(project), foreignTenant),
  ).rejects.toThrow('not found');
});
it('blocks writes through guessed IDs in another team and rejects outside assignees', async () => {
  const hidden = (await TaskModel.findOne({ number: 'D-1' }))!;
  await expect(within(manager, () => moveTask(String(hidden._id), 'In progress'))).rejects.toThrow(
    'Task not found',
  );
  await expect(
    within(manager, () => addSubtask(String(hidden._id), 'Injected work')),
  ).rejects.toThrow('not accessible');
  await expect(within(manager, () => archiveTask(String(hidden._id)))).rejects.toThrow(
    'not accessible',
  );
  await expect(
    within(outsider, () => createTask({ spaceId: project, title: 'Outside team' })),
  ).rejects.toThrow('not accessible');
  await expect(
    within(manager, () =>
      createTask({ spaceId: project, title: 'Wrong owner', assigneeIds: [String(outsider)] }),
    ),
  ).rejects.toThrow('members');
  expect((await TaskModel.findById(hidden._id))?.status).toBe('To do');
});

it('creates a project with team scope and custom statuses in its initial record', async () => {
  const id = await within(admin, () =>
    createSpace({
      name: 'New delivery',
      teamIds: [teamId],
      dueDate: '2027-01-15',
      statuses: [
        { name: 'Ready', isClosed: false },
        { name: 'Finished', isClosed: true },
      ],
    }),
  );
  const row = await SpaceModel.findById(id);
  expect(row?.teamIds.map(String)).toEqual([teamId]);
  expect(row?.statuses.map((status) => status.name)).toEqual(['Ready', 'Finished']);
  expect(row?.dueDate?.toISOString().slice(0, 10)).toBe('2027-01-15');
  expect(await within(employee, () => canOpenSpace(id))).toBe(true);
  expect(await within(outsider, () => canOpenSpace(id))).toBe(false);
});
it('rejects invalid initial scope or statuses before creating any project', async () => {
  const before = await SpaceModel.countDocuments();
  await expect(
    within(manager, () => createSpace({ name: 'Denied', teamIds: [teamId] })),
  ).rejects.toThrow('administrator');
  const foreign = await TeamModel.create({
    tenantId: foreignTenant,
    name: 'Foreign',
    nameKey: 'foreign',
    status: 'active',
  });
  await expect(
    within(admin, () => createSpace({ name: 'Foreign', teamIds: [String(foreign._id)] })),
  ).rejects.toThrow('active teams');
  await TeamModel.updateOne({ _id: otherTeam }, { $set: { endDate: '2000-01-01' } });
  await expect(
    within(admin, () => createSpace({ name: 'Expired', teamIds: [otherTeam] })),
  ).rejects.toThrow('active teams');
  await expect(
    within(admin, () =>
      createSpace({ name: 'Invalid', statuses: [{ name: 'Only', isClosed: false }] }),
    ),
  ).rejects.toThrow('statuses');
  await expect(
    within(admin, () =>
      createSpace({ name: 'Outside', teamIds: [teamId], memberIds: [String(outsider)] }),
    ),
  ).rejects.toThrow('belong');
  expect(await SpaceModel.countDocuments()).toBe(before);
});
it('creates a member-assigned project without granting workspace visibility', async () => {
  const id = await within(admin, () =>
    createSpace({ name: 'Member project', memberIds: [String(employee)] }),
  );
  expect(await within(employee, () => canOpenSpace(id))).toBe(true);
  expect(await within(outsider, () => canOpenSpace(id))).toBe(false);
});

it('shows each connected task once with all actor roles, without unrelated workspace work', async () => {
  await TaskModel.updateOne(
    { _id: taskId },
    {
      $set: {
        assigneeIds: [employee, manager],
        watcherIds: [manager],
        'review.reviewerId': manager,
        createdById: manager,
      },
    },
  );
  await TaskModel.collection.updateOne(
    { _id: new Types.ObjectId(taskId) },
    { $set: { createdById: manager } },
  );
  const rows = await within(manager, myConnectedWork);
  expect(rows).toHaveLength(1);
  expect(rows[0].id).toBe(taskId);
  expect(rows[0].connections).toEqual(['Assignee', 'Manager', 'Following', 'Reviewer', 'Creator']);
  const captain = await within(backup, myConnectedWork);
  expect(captain[0].connections).toEqual(['Manager', 'Team Leader']);
  expect(await within(admin, myConnectedWork)).toHaveLength(0);
});
it('keeps connected work inside private folder, personal-work and tenant boundaries', async () => {
  const folder = await FolderModel.create({
    tenantId,
    spaceId: project,
    name: 'Private',
    memberIds: [employee],
  });
  await TaskModel.updateOne(
    { _id: taskId },
    { $set: { folderId: folder._id, watcherIds: [manager] } },
  );
  const personal = await SpaceModel.create({
    tenantId,
    name: 'Private personal',
    isPersonal: true,
    memberIds: [employee],
  });
  await TaskModel.create({
    tenantId,
    spaceId: personal._id,
    number: 'PRIVATE-1',
    title: 'Personal secret',
    watcherIds: [manager],
    status: 'To do',
  });
  await TaskModel.create({
    tenantId: foreignTenant,
    spaceId: new Types.ObjectId(),
    number: 'FOREIGN-1',
    title: 'Foreign secret',
    assigneeIds: [manager],
    status: 'To do',
  });
  expect(await within(manager, myConnectedWork)).toEqual([]);
  expect((await within(employee, myConnectedWork)).map((task) => task.id)).toEqual([taskId]);
});
it('keeps followed and completed work available without granting general team leadership', async () => {
  await TaskModel.updateOne(
    { _id: taskId },
    { $set: { watcherIds: [backup], isClosed: true, status: 'Done' } },
  );
  const rows = await within(backup, myConnectedWork);
  expect(rows[0].isClosed).toBe(true);
  expect(rows[0].connections).toContain('Following');
  await UserModel.updateOne({ _id: backup }, { $set: { status: 'suspended' } });
  await expect(within(backup, myConnectedWork)).rejects.toThrow('Work access denied');
});
