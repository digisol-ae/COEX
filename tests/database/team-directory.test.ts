import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { connectForTests, disconnectFromTests, clearDatabase } from '../setup';
import { UserModel } from '@coex/shared/core/models/user.model';
import { runWithContext } from '@/lib/tenant-context';
import { listTeamDirectory } from '@/modules/core/services/staff.service';
const tenantId = new Types.ObjectId();
const userId = new Types.ObjectId();
beforeAll(() => connectForTests('team_directory'));
afterAll(disconnectFromTests);
beforeEach(clearDatabase);
it('returns only active, undeleted staff in the workspace and only directory fields', async () => {
  const base = {
    tenantId,
    role: 'agent' as const,
    status: 'active' as const,
    passwordHash: 'private-hash',
    permissionGrants: ['user.manage'],
  };
  await UserModel.create([
    { ...base, name: 'Zara', title: 'Team Captain', email: 'zara@example.test' },
    { ...base, name: 'Ali', email: 'ali@example.test' },
    { ...base, name: 'Other tenant', email: 'other@example.test', tenantId: new Types.ObjectId() },
    { ...base, name: 'Client', email: 'client@example.test', role: 'client_contact' },
    { ...base, name: 'Suspended', email: 'suspended@example.test', status: 'suspended' },
    { ...base, name: 'Invited', email: 'invited@example.test', status: 'invited' },
    { ...base, name: 'Deleted', email: 'deleted@example.test', deletedAt: new Date() },
  ]);
  // Platform administration must still stay inside the current workspace.
  const members = await runWithContext(
    { tenantId, userId, isPlatformAdmin: true },
    listTeamDirectory,
  );
  expect(members.map((member) => member.name)).toEqual(['Ali', 'Zara']);
  expect(members[1].title).toBe('Team Captain');
  expect(members[0].title).toBeNull();
  for (const member of members)
    expect(Object.keys(member).sort()).toEqual(['email', 'id', 'name', 'title']);
});
