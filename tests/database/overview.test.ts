import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { renderToStaticMarkup } from 'react-dom/server';
import { connectForTests, clearDatabase, createTestTenants, disconnectFromTests } from '../setup';
import { runWithContext } from '@/lib/tenant-context';
import { loadMyOverview } from '@/modules/core/services/overview.service';
import { OverviewContent } from '@/app/(app)/dashboard/overview-content';
import { TenantModel } from '@coex/shared/core/models/tenant.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import { TeamModel } from '@coex/shared/core/models/team.model';
import { SpaceModel } from '@coex/shared/tasks/models/space.model';
import { FolderModel } from '@coex/shared/tasks/models/folder.model';
import { TaskModel } from '@coex/shared/tasks/models/task.model';
import { DeskFocusModel } from '@coex/shared/tasks/models/desk-focus.model';
import { PAYROLL_MODELS } from '@coex/shared/payroll/models/record.model';
const tenantId = new Types.ObjectId(),
  foreign = new Types.ObjectId();
const ids = Object.fromEntries(
  ['member', 'captain', 'manager', 'admin', 'owner', 'hr', 'accounts', 'outsider'].map((key) => [
    key,
    new Types.ObjectId(),
  ]),
);
const within = <T>(key: string, fn: () => T) =>
  runWithContext({ tenantId, userId: ids[key], isPlatformAdmin: key === 'owner' }, fn);
let project: Types.ObjectId, memberTask: Types.ObjectId;
beforeAll(() => connectForTests('overview'));
afterAll(disconnectFromTests);
beforeEach(async () => {
  await clearDatabase();
  await createTestTenants(tenantId, foreign);
  for (const [name, _id] of Object.entries(ids))
    await UserModel.create({
      _id,
      tenantId,
      name,
      email: `${name}@overview.test`,
      role: name === 'owner' ? 'platform_admin' : name === 'admin' ? 'tenant_admin' : 'agent',
      permissionGrants:
        name === 'hr' ? ['payroll.manage'] : name === 'accounts' ? ['payroll.pay'] : [],
    });
  const team = await TeamModel.create({
    tenantId,
    name: 'Support',
    nameKey: 'support',
    status: 'active',
    memberIds: [ids.member, ids.captain],
    captainIds: [ids.captain],
    managerIds: [ids.manager],
    primaryManagerId: ids.manager,
  });
  const space = await SpaceModel.create({ tenantId, name: 'Support project', teamIds: [team._id] });
  project = space._id;
  const other = await SpaceModel.create({
    tenantId,
    name: 'Other project',
    memberIds: [ids.outsider],
  });
  const task = await TaskModel.create({
    tenantId,
    spaceId: project,
    number: 'OV-1',
    title: 'Member overdue work',
    status: 'To do',
    assigneeIds: [ids.member],
    endAt: new Date('2020-01-01'),
  });
  memberTask = task._id;
  await TaskModel.create({
    tenantId,
    spaceId: other._id,
    number: 'OV-OTHER',
    title: 'Other team work',
    status: 'To do',
    assigneeIds: [ids.outsider],
  });
  await UserModel.create({
    tenantId: foreign,
    name: 'Foreign invite',
    email: 'foreign@overview.test',
    role: 'agent',
    status: 'invited',
  });
});
it('case 1: member sees only own tasks and private focus, no team/admin/payroll operations', async () => {
  await within('member', async () => {
    await DeskFocusModel.create({ tenantId, userId: ids.member, kind: 'task', itemId: memberTask });
    const data = await loadMyOverview();
    expect(data.personal?.open).toBe(1);
    expect(data.personal?.focus[0].title).toBe('Member overdue work');
    expect(data.actions.map((a) => a.id)).toEqual(['my-overdue']);
    expect(data.team).toBeNull();
    expect(data.admin).toBeNull();
    expect(data.payroll).toBeNull();
    const html = renderToStaticMarkup(OverviewContent({ data }));
    expect(html).toContain('Needs your attention');
    expect(html).not.toContain('Workspace administration');
    expect(html).not.toContain('/payroll/my-pay');
    expect(html).not.toContain('Other team work');
  });
});
it('case 2: captain gets scoped team summary without a global role or other-team counts', async () => {
  const data = await within('captain', loadMyOverview);
  expect(data.personal?.open).toBe(0);
  expect(data.team).toMatchObject({ open: 1, overdue: 1, scoped: true });
  expect(data.admin).toBeNull();
  expect(data.actions.map((item) => item.id)).toEqual(['team-overdue']);
});
it('case 3: manager respects private folders and sees a distinct personal summary', async () => {
  const folder = await FolderModel.create({
    tenantId,
    spaceId: project,
    name: 'Private',
    memberIds: [ids.member],
  });
  await TaskModel.updateOne({ _id: memberTask }, { $set: { folderId: folder._id } });
  const data = await within('manager', loadMyOverview);
  expect(data.team?.open).toBe(0);
  expect(data.personal?.open).toBe(0);
  expect(data.personal?.focus).toEqual([]);
});
it('case 4: administrator sees current-workspace staff invitations only', async () => {
  await UserModel.create([
    {
      tenantId,
      name: 'Pending staff',
      email: 'pending@overview.test',
      role: 'agent',
      status: 'invited',
    },
    {
      tenantId,
      name: 'Pending client',
      email: 'client@overview.test',
      role: 'client_contact',
      status: 'invited',
    },
  ]);
  const data = await within('admin', loadMyOverview);
  expect(data.admin?.invitations).toBe(1);
  expect(data.actions.find((a) => a.id === 'invitations')?.count).toBe(1);
  expect(data.team?.open).toBe(2);
  expect(data.payroll).toBeNull();
});
it('case 5: delegated HR sees preparation counts without salary payload or admin rights', async () => {
  await TenantModel.updateOne({ _id: tenantId }, { $set: { 'modules.payroll': true } });
  await PAYROLL_MODELS.run.create({
    tenantId,
    key: 'draft',
    status: 'draft',
    data: { secretSalaryMinorUnits: 987654321 },
  });
  const data = await within('hr', loadMyOverview);
  expect(data.payroll).toMatchObject({ prepare: true, pay: false, draftRuns: 1 });
  expect(data.admin).toBeNull();
  expect(JSON.stringify(data)).not.toContain('987654321');
  expect(JSON.stringify(data)).not.toContain('secretSalary');
});
it('case 6: Accounts sees approved-run counts, not HR preparation or other-tenant runs', async () => {
  await TenantModel.updateOne({ _id: tenantId }, { $set: { 'modules.payroll': true } });
  await PAYROLL_MODELS.run.create([
    { tenantId, key: 'approved', status: 'approved', data: {} },
    { tenantId: foreign, key: 'foreign-approved', status: 'approved', data: {} },
  ]);
  const data = await within('accounts', loadMyOverview);
  expect(data.payroll).toMatchObject({ prepare: false, pay: true, approvedRuns: 1 });
  expect(data.actions).toEqual([]);
  expect(data.admin).toBeNull();
});
it('case 7: combined manager/captain/admin responsibilities appear once each', async () => {
  await TeamModel.updateOne(
    { tenantId, name: 'Support' },
    { $addToSet: { managerIds: ids.admin, captainIds: ids.admin, memberIds: ids.admin } },
  );
  const data = await within('admin', loadMyOverview);
  const html = renderToStaticMarkup(OverviewContent({ data }));
  expect(html.match(/Team Overview/g)).toHaveLength(1);
  expect(html.match(/Workspace administration/g)).toHaveLength(1);
  expect(html.match(/<h3[^>]*>My Desk/g)).toHaveLength(1);
});
it('case 8: disabled modules and empty actions produce no irrelevant cards', async () => {
  await TenantModel.updateOne(
    { _id: tenantId },
    { $set: { modules: { tasks: false, crm: false, tickets: false, payroll: false } } },
  );
  const data = await within('member', loadMyOverview);
  expect(data.actions).toEqual([]);
  const html = renderToStaticMarkup(OverviewContent({ data }));
  expect(html).not.toContain('Needs your attention');
  expect(html).not.toContain('Payroll workspace');
  expect(html).toContain('No work modules');
});
it('case 9: platform owner stays in current workspace and never receives platform-wide data', async () => {
  const space = await SpaceModel.create({ tenantId: foreign, name: 'Foreign project' });
  await TaskModel.create({
    tenantId: foreign,
    spaceId: space._id,
    number: 'FOREIGN',
    title: 'Foreign secret',
    status: 'To do',
  });
  const data = await within('owner', loadMyOverview);
  expect(data.team?.open).toBe(2);
  expect(data.admin?.invitations).toBe(0);
  expect(JSON.stringify(data)).not.toContain('Foreign');
});
it('case 10: stale and foreign actor contexts fail closed', async () => {
  await UserModel.updateOne({ _id: ids.member }, { $set: { status: 'suspended' } });
  await expect(within('member', loadMyOverview)).rejects.toThrow('Overview access denied');
  await expect(
    runWithContext({ tenantId: foreign, userId: ids.owner, isPlatformAdmin: true }, loadMyOverview),
  ).rejects.toThrow('Overview access denied');
});
it('case 11: review action disappears after review, sent count follows requester only', async () => {
  await TaskModel.updateOne(
    { _id: memberTask },
    {
      $set: {
        review: { requestedBy: ids.member, reviewerId: ids.manager, requestedAt: new Date() },
      },
    },
  );
  const inbox = await within('manager', loadMyOverview);
  expect(inbox.actions.find((item) => item.id === 'reviews')?.count).toBe(1);
  expect((await within('member', loadMyOverview)).requests?.pending).toBe(1);
  await TaskModel.updateOne({ _id: memberTask }, { $set: { 'review.reviewedAt': new Date() } });
  expect(
    (await within('manager', loadMyOverview)).actions.some((item) => item.id === 'reviews'),
  ).toBe(false);
  expect((await within('member', loadMyOverview)).requests?.pending).toBe(0);
});
it('case 12: cover count excludes accepted or expired cover requests', async () => {
  await TenantModel.updateOne({ _id: tenantId }, { $set: { 'modules.payroll': true } });
  await PAYROLL_MODELS.leave.create([
    {
      tenantId,
      key: 'pending-cover',
      status: 'pending',
      data: {
        coverUserId: String(ids.member),
        coverStatus: 'pending',
        from: '2099-06-10',
        to: '2099-06-11',
      },
    },
    {
      tenantId,
      key: 'accepted-cover',
      status: 'pending',
      data: {
        coverUserId: String(ids.member),
        coverStatus: 'accepted',
        from: '2099-06-10',
        to: '2099-06-11',
      },
    },
    {
      tenantId,
      key: 'expired-cover',
      status: 'pending',
      data: {
        coverUserId: String(ids.member),
        coverStatus: 'pending',
        from: '2020-01-01',
        to: '2020-01-02',
      },
    },
  ]);
  const data = await within('member', loadMyOverview);
  expect(data.actions.find((item) => item.id === 'cover')?.count).toBe(1);
  expect(JSON.stringify(data)).not.toContain('coverUserId');
});
it('case 13: user.manage granted to an ordinary member does not expose workspace administration', async () => {
  await UserModel.updateOne({ _id: ids.member }, { $set: { permissionGrants: ['user.manage'] } });
  const data = await within('member', loadMyOverview);
  expect(data.admin).toBeNull();
  expect(data.actions.some((item) => item.id === 'invitations')).toBe(false);
});
it('case 14: removal of leadership immediately removes reporting cards', async () => {
  expect((await within('captain', loadMyOverview)).team).not.toBeNull();
  await TeamModel.updateOne(
    { tenantId, name: 'Support' },
    { $set: { captainIds: [], endDate: '2020-01-01' } },
  );
  const data = await within('captain', loadMyOverview);
  expect(data.team).toBeNull();
  expect(data.actions.some((item) => item.id === 'team-overdue')).toBe(false);
});
