import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { clearDatabase, connectForTests, disconnectFromTests } from '../setup';
import { UserModel } from '@coex/shared/core/models/user.model';
import { TeamModel } from '@coex/shared/core/models/team.model';
import { AuditLogModel } from '@coex/shared/core/models/audit-log.model';
import { permissionsFor } from '@coex/shared/core/permissions';
import { runWithContext } from '@/lib/tenant-context';
import {
  saveTeam,
  teamStructure,
  updateTeamProfile,
  TeamInput,
} from '@/modules/core/services/team.service';
const tenantId = new Types.ObjectId(),
  otherTenant = new Types.ObjectId();
const admin = new Types.ObjectId(),
  member = new Types.ObjectId(),
  captain = new Types.ObjectId(),
  manager = new Types.ObjectId(),
  external = new Types.ObjectId(),
  client = new Types.ObjectId();
const within = <T>(userId: Types.ObjectId, fn: () => Promise<T>, workspace = tenantId) =>
  runWithContext({ tenantId: workspace, userId, isPlatformAdmin: false }, fn);
const active = () => ({
  name: 'Support',
  status: 'active' as const,
  memberIds: [String(member), String(captain)],
  captainIds: [String(captain)],
  managerIds: [String(manager)],
  primaryManagerId: String(manager),
});
beforeAll(() => connectForTests('team_structure'));
afterAll(disconnectFromTests);
beforeEach(async () => {
  await clearDatabase();
  await UserModel.create([
    {
      _id: admin,
      tenantId,
      name: 'Workspace Administrator',
      email: 'admin@example.test',
      role: 'tenant_admin',
    },
    { _id: member, tenantId, name: 'Contributor', email: 'member@example.test', role: 'agent' },
    { _id: captain, tenantId, name: 'Captain', email: 'captain@example.test', role: 'agent' },
    { _id: manager, tenantId, name: 'Manager', email: 'manager@example.test', role: 'agent' },
    {
      _id: external,
      tenantId: otherTenant,
      name: 'Other workspace',
      email: 'external@example.test',
      role: 'tenant_admin',
    },
    { _id: client, tenantId, name: 'Client', email: 'client@example.test', role: 'client_contact' },
  ]);
});
it('supports admin, manager and captain together, multiple leaders, and multiple teams', async () => {
  await within(admin, () =>
    saveTeam({
      ...active(),
      memberIds: [String(admin), String(member), String(captain)],
      captainIds: [String(admin), String(captain)],
      managerIds: [String(admin), String(manager)],
      primaryManagerId: String(admin),
    }),
  );
  await within(admin, () =>
    saveTeam({
      ...active(),
      name: 'Delivery',
      memberIds: [String(admin)],
      captainIds: [String(admin)],
    }),
  );
  const data = await within(admin, () => teamStructure());
  expect(data.teams).toHaveLength(2);
  const support = data.teams.find((team) => team.name === 'Support')!;
  expect(support.managerIds).toEqual([String(admin), String(manager)]);
  expect(support.captainIds).toEqual([String(admin), String(captain)]);
  expect(data.people.find((person) => person.id === String(admin))?.workspaceRole).toBe(
    'tenant_admin',
  );
});
it('defaults staff to Team Member and edits seniority without changing access', async () => {
  const before = (await UserModel.findById(member))!;
  expect(before.userLevel).toBe('member');
  const permissions = [...permissionsFor(before)];
  await within(admin, () =>
    updateTeamProfile({
      userId: String(member),
      version: 0,
      userLevel: 'senior',
      title: 'Managing Director',
    }),
  );
  const after = (await UserModel.findById(member))!;
  expect(after.userLevel).toBe('senior');
  expect(after.title).toBe('Managing Director');
  expect([...permissionsFor(after)]).toEqual(permissions);
  expect(after.role).toBe('agent');
  await expect(
    within(admin, () =>
      updateTeamProfile({ userId: String(member), version: 0, userLevel: 'member', title: '' }),
    ),
  ).rejects.toThrow('changed');
});
it('limits an ordinary member to assigned teams and their directory projection', async () => {
  await within(admin, () => saveTeam(active()));
  await within(admin, () =>
    saveTeam({
      ...active(),
      name: 'Private team',
      memberIds: [String(admin)],
      captainIds: [String(admin)],
    }),
  );
  const data = await within(member, () => teamStructure());
  expect(data.teams.map((team) => team.name)).toEqual(['Support']);
  expect(data.people.map((person) => person.id).sort()).toEqual(
    [member, captain, manager].map(String).sort(),
  );
  expect(data.people[0]).not.toHaveProperty('permissionGrants');
  expect(data.people[0]).not.toHaveProperty('email');
  await expect(within(member, () => teamStructure('all'))).rejects.toThrow('All-teams');
});
it('does not grant global work or payroll access to team leaders', async () => {
  const before = [...permissionsFor((await UserModel.findById(captain))!)];
  const id = await within(admin, () => saveTeam(active()));
  expect([...permissionsFor((await UserModel.findById(captain))!)]).toEqual(before);
  expect((await within(captain, () => teamStructure())).teams[0].id).toBe(id);
  await expect(within(captain, () => saveTeam({ ...active(), id, revision: 0 }))).rejects.toThrow(
    'access',
  );
  await expect(
    within(captain, () =>
      updateTeamProfile({ userId: String(admin), version: 0, userLevel: 'senior', title: '' }),
    ),
  ).rejects.toThrow('access');
});
it('rejects foreign-workspace and client assignments and mutations', async () => {
  for (const invalid of [external, client])
    await expect(
      within(admin, () => saveTeam({ ...active(), memberIds: [String(invalid), String(captain)] })),
    ).rejects.toThrow('staff');
  const id = await within(admin, () => saveTeam(active()));
  await expect(
    within(external, () => saveTeam({ ...active(), id, revision: 0 }), otherTenant),
  ).rejects.toThrow('changed');
  await expect(within(client, () => teamStructure())).rejects.toThrow('access');
  await expect(
    within(admin, () =>
      updateTeamProfile({ userId: String(external), version: 0, userLevel: 'senior', title: '' }),
    ),
  ).rejects.toThrow('changed');
});
it('allows incomplete drafts and requires captain membership and a primary manager for activation', async () => {
  await within(admin, () => saveTeam({ name: 'Draft team' }));
  await expect(
    within(admin, () => saveTeam({ name: 'Incomplete', status: 'active' })),
  ).rejects.toThrow('active team');
  await expect(
    within(admin, () => saveTeam({ ...active(), memberIds: [String(member)] })),
  ).rejects.toThrow('captain');
  await expect(
    within(admin, () => saveTeam({ ...active(), primaryManagerId: String(member) })),
  ).rejects.toThrow('primary manager');
});
it('rejects suspended assignments and leaders; removes live team visibility on suspension', async () => {
  await UserModel.updateOne({ _id: captain }, { $set: { status: 'suspended' } });
  await expect(within(admin, () => saveTeam(active()))).rejects.toThrow('active staff');
  await UserModel.updateOne({ _id: captain }, { $set: { status: 'active' } });
  await within(admin, () => saveTeam(active()));
  await UserModel.updateOne({ _id: captain }, { $set: { status: 'suspended' } });
  await expect(within(captain, () => teamStructure())).rejects.toThrow('access');
});
it('prevents stale or concurrent team edits from replacing a completed change', async () => {
  const id = await within(admin, () => saveTeam(active()));
  const results = await Promise.allSettled([
    within(admin, () => saveTeam({ ...active(), id, revision: 0, description: 'First' })),
    within(admin, () => saveTeam({ ...active(), id, revision: 0, description: 'Second' })),
  ]);
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  expect((await TeamModel.findById(id))?.revision).toBe(1);
});
it('archives without deleting history, removes My teams visibility and allows explicit restoration', async () => {
  const id = await within(admin, () => saveTeam(active()));
  await within(admin, () => saveTeam({ ...active(), id, revision: 0, status: 'archived' }));
  expect((await within(member, () => teamStructure())).teams).toHaveLength(0);
  expect((await within(admin, () => teamStructure('all'))).teams[0].status).toBe('archived');
  await within(admin, () => saveTeam({ ...active(), id, revision: 1 }));
  expect((await within(member, () => teamStructure())).teams).toHaveLength(1);
  expect(await AuditLogModel.countDocuments({ entityId: id })).toBe(3);
});
it('rejects duplicate team names and normalizes repeated IDs', async () => {
  const id = await within(admin, () =>
    saveTeam({ ...active(), memberIds: [...active().memberIds, String(member).toUpperCase()] }),
  );
  expect((await TeamModel.findById(id))?.memberIds).toHaveLength(2);
  await expect(within(admin, () => saveTeam({ ...active(), name: ' support ' }))).rejects.toThrow(
    'already exists',
  );
});
it('removing one team responsibility preserves other assignments and access', async () => {
  const support = await within(admin, () => saveTeam(active()));
  await within(admin, () =>
    saveTeam({
      ...active(),
      name: 'Delivery',
      memberIds: [String(captain)],
      captainIds: [String(captain)],
      managerIds: [String(captain)],
      primaryManagerId: String(captain),
    }),
  );
  await within(admin, () =>
    saveTeam({
      ...active(),
      id: support,
      revision: 0,
      memberIds: [String(member)],
      captainIds: [String(member)],
    }),
  );
  const data = await within(captain, () => teamStructure());
  expect(data.teams.map((team) => team.name)).toEqual(['Delivery']);
  expect(data.teams[0].managerIds).toEqual([String(captain)]);
});
it('validates temporary team dates', async () => {
  expect(TeamInput.safeParse({ name: 'Bad date', endDate: '2026-02-31' }).success).toBe(false);
  await expect(
    within(admin, () => saveTeam({ ...active(), endDate: '2020-01-01' })),
  ).rejects.toThrow('end date');
});
