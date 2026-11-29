import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { connectForTests, disconnectFromTests, clearDatabase } from '../setup';
import { UserModel } from '@coex/shared/core/models/user.model';
import { TenantModel } from '@coex/shared/core/models/tenant.model';
import { runWithContext } from '@/lib/tenant-context';
import {
  listUsers,
  createUser,
  updateUserRole,
  updateUserAccess,
  setUserStatus,
  resetPassword,
} from '@/modules/core/services/user.service';
const tenantId = new Types.ObjectId(),
  actorId = new Types.ObjectId(),
  targetId = new Types.ObjectId();
const within = <T>(work: () => Promise<T>, isPlatformAdmin = false) =>
  runWithContext({ tenantId, userId: actorId, isPlatformAdmin }, work);
beforeAll(() => connectForTests('user_administration'));
afterAll(disconnectFromTests);
beforeEach(async () => {
  await clearDatabase();
  await TenantModel.create({ _id: tenantId, name: 'Account review', slug: 'account-review' });
  await UserModel.create([
    {
      _id: actorId,
      tenantId,
      name: 'Admin',
      email: 'admin@example.test',
      role: 'tenant_admin',
      status: 'active',
    },
    {
      _id: targetId,
      tenantId,
      name: 'Member',
      email: 'member@example.test',
      role: 'agent',
      status: 'active',
      passwordHash: 'unchanged',
    },
    {
      tenantId,
      name: 'Client',
      email: 'client@example.test',
      role: 'client_contact',
      status: 'active',
    },
    {
      tenantId: new Types.ObjectId(),
      name: 'Foreign',
      email: 'foreign@example.test',
      role: 'agent',
      status: 'active',
    },
  ]);
});
async function denied() {
  const calls: (() => Promise<unknown>)[] = [
    () => listUsers(),
    () => listUsers({ kind: 'customers' }),
    () => createUser({ name: 'New', email: 'new@example.test', role: 'agent' }),
    () => updateUserRole(String(targetId), 'manager'),
    () => updateUserAccess(String(targetId), { grants: ['user.manage'], denials: [] }),
    () => setUserStatus(String(targetId), 'suspended'),
    () => resetPassword(String(targetId)),
  ];
  for (const work of calls) await expect(within(work)).rejects.toThrow('workspace administrator');
  expect((await UserModel.findById(targetId).select('+passwordHash'))?.passwordHash).toBe(
    'unchanged',
  );
  expect((await UserModel.findById(targetId))?.role).toBe('agent');
  expect((await UserModel.findById(targetId))?.status).toBe('active');
}
it.each(['manager', 'agent', 'client_contact'])(
  'denies all account operations to %s even with user.manage',
  async (role) => {
    await UserModel.updateOne(
      { _id: actorId },
      { $set: { role, permissionGrants: ['user.manage'] } },
    );
    await denied();
  },
);
it.each([
  { status: 'suspended' },
  { deletedAt: new Date() },
  { mustChangePassword: true },
  { permissionDenials: ['user.manage'] },
  { tenantId: new Types.ObjectId() },
])('denies an unavailable or unauthorized stored administrator: %j', async (changes) => {
  await UserModel.updateOne({ _id: actorId }, { $set: changes });
  await denied();
});
it('allows a workspace admin and keeps staff and portal lists tenant-scoped and separate', async () => {
  expect((await within(() => listUsers())).map((user) => user.name).sort()).toEqual([
    'Admin',
    'Member',
  ]);
  expect((await within(() => listUsers({ kind: 'customers' }))).map((user) => user.name)).toEqual([
    'Client',
  ]);
  await within(() => updateUserRole(String(targetId), 'manager'));
  expect((await UserModel.findById(targetId))?.role).toBe('manager');
});
it('allows an authenticated platform owner in the selected workspace but rejects a forged context flag', async () => {
  await expect(within(() => listUsers(), true)).resolves.toHaveLength(2);
  await UserModel.updateOne(
    { _id: actorId },
    { $set: { role: 'manager', permissionGrants: ['user.manage'] } },
  );
  await expect(within(() => listUsers(), true)).rejects.toThrow('workspace administrator');
  await UserModel.updateOne(
    { _id: actorId },
    { $set: { role: 'platform_admin', tenantId: new Types.ObjectId() } },
  );
  await expect(within(() => listUsers(), true)).resolves.toHaveLength(1);
  await expect(within(() => listUsers(), false)).rejects.toThrow('workspace administrator');
});
