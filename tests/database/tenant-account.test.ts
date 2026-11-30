import { beforeAll, beforeEach, afterAll, describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { connectForTests, clearDatabase, disconnectFromTests } from '../setup';
import { runWithContext, type RequestContext } from '@/lib/tenant-context';
import {
  listWorkspaceAdministrators,
  manageTenantAccount,
} from '@/modules/core/services/tenant-account.service';
import {
  resetPasswordWithToken,
  resetLinkIsValid,
} from '@/modules/core/services/password-reset.service';
import { activateTrialAdministrator } from '@/modules/core/services/trial-registration.service';
import { TenantModel } from '@coex/shared/core/models/tenant.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import { TrialApplicationModel } from '@coex/shared/core/models/trial-application.model';
import { PasswordResetModel } from '@coex/shared/core/models/password-reset.model';
import { EmailSettingsModel } from '@coex/shared/core/models/email-settings.model';
import { EmailOutboxModel } from '@coex/shared/core/models/email-outbox.model';
import { AuditLogModel } from '@coex/shared/core/models/audit-log.model';

let actor: RequestContext;
let tenantId: string;
let userId: string;
const originalUrl = process.env.COEX_APP_URL;
const asOwner = <T>(work: () => T) => runWithContext(actor, work);
const operate = (operation: 'reset-link' | 'resend-invitation' | 'reactivate', overrides = {}) =>
  asOwner(() =>
    manageTenantAccount({
      tenantId,
      userId,
      operation,
      reason: 'Owner requested account recovery',
      ...overrides,
    }),
  );
async function invite(status = 'invited') {
  await UserModel.updateOne({ _id: userId }, { $set: { status } });
  return TrialApplicationModel.create({
    companyName: 'Client',
    slug: 'client',
    adminName: 'Client admin',
    email: 'admin@client.test',
    status: 'approved',
    tenantId,
    userId,
    verificationTokenHash: 'verified',
    verificationExpiresAt: new Date(),
    lastIssuedAt: new Date(Date.now() - 120_000),
    activationTokenHash: 'old-token',
  });
}
async function mailedToken() {
  const mail = await EmailOutboxModel.findOne().sort({ createdAt: -1 });
  expect(String(mail?.tenantId)).toBe(String(actor.tenantId));
  expect(mail?.to).toBe('admin@client.test');
  return mail!.text.match(/token=([A-Za-z0-9_-]{43})/)![1];
}
beforeAll(async () => {
  process.env.COEX_APP_URL = 'http://localhost:3112';
  await connectForTests('tenant_account');
});
beforeEach(async () => {
  await clearDatabase();
  const platform = await TenantModel.create({ name: 'Platform', slug: 'platform' });
  const owner = await UserModel.create({
    tenantId: platform._id,
    name: 'Platform Owner',
    email: 'owner@platform.test',
    role: 'platform_admin',
  });
  actor = { tenantId: platform._id, userId: owner._id, isPlatformAdmin: true };
  const tenant = await TenantModel.create({ name: 'Client', slug: 'client' });
  tenantId = String(tenant._id);
  const user = await UserModel.create({
    tenantId,
    name: 'Client admin',
    email: 'admin@client.test',
    role: 'tenant_admin',
    passwordHash: 'existing-hash',
  });
  userId = String(user._id);
  await EmailSettingsModel.create({
    tenantId: platform._id,
    outbound: { enabled: true, host: 'localhost', port: 2525, fromAddress: 'admin@platform.test' },
  });
});
afterAll(async () => {
  if (originalUrl === undefined) delete process.env.COEX_APP_URL;
  else process.env.COEX_APP_URL = originalUrl;
  await disconnectFromTests();
});

describe('platform workspace administrator recovery', () => {
  it('lists every actual administrator without exposing password fields or non-admin accounts', async () => {
    await UserModel.create({
      tenantId,
      name: 'Second admin',
      email: 'second@client.test',
      role: 'tenant_admin',
    });
    await UserModel.create({
      tenantId,
      name: 'Member',
      email: 'member@client.test',
      role: 'agent',
    });
    const accounts = await asOwner(() => listWorkspaceAdministrators(tenantId));
    expect(accounts).toHaveLength(2);
    expect(JSON.stringify(accounts)).not.toContain('Hash');
    expect(JSON.stringify(accounts)).not.toContain('member@');
  });
  it('queues a target-scoped reset link from platform mail without changing the password; link works once', async () => {
    expect(await operate('reset-link')).toContain('queued');
    expect((await UserModel.findById(userId).select('+passwordHash'))?.passwordHash).toBe(
      'existing-hash',
    );
    const token = await mailedToken();
    expect(await resetLinkIsValid(token)).toBe(true);
    const row = await PasswordResetModel.findOne({ userId });
    expect(String(row?.tenantId)).toBe(tenantId);
    expect(row?.tokenHash).not.toBe(token);
    await resetPasswordWithToken(token, 'Meadow lantern cobalt river!');
    expect(await resetLinkIsValid(token)).toBe(false);
    expect(await AuditLogModel.countDocuments({ action: 'tenant.administrator_reset_link' })).toBe(
      2,
    );
  });
  it('resends an activation link for an invited trial administrator and preserves invitation until used', async () => {
    await invite();
    expect(await operate('resend-invitation')).toBe('Activation email queued.');
    expect((await UserModel.findById(userId))?.status).toBe('invited');
    const token = await mailedToken();
    await activateTrialAdministrator(token, 'Meadow lantern cobalt river!');
    expect((await UserModel.findById(userId))?.status).toBe('active');
    await expect(
      activateTrialAdministrator(token, 'Meadow lantern cobalt river!'),
    ).rejects.toThrow();
  });
  it('reactivates only the account, queues no mail, and keeps commercial settings unchanged', async () => {
    await UserModel.updateOne({ _id: userId }, { $set: { status: 'suspended' } });
    const before = (await TenantModel.findById(tenantId))?.commercial;
    await operate('reactivate');
    expect((await UserModel.findById(userId))?.status).toBe('active');
    expect(JSON.stringify((await TenantModel.findById(tenantId))?.commercial)).toBe(
      JSON.stringify(before),
    );
    expect(await EmailOutboxModel.countDocuments()).toBe(0);
  });
  it('restores a suspended unactivated administrator to invited rather than bypassing onboarding', async () => {
    await invite('suspended');
    await operate('reactivate');
    expect((await UserModel.findById(userId))?.status).toBe('invited');
    expect(
      (await asOwner(() => listWorkspaceAdministrators(tenantId)))[0].canResendInvitation,
    ).toBe(true);
  });
  it('enforces staff-seat limits during reactivation', async () => {
    await UserModel.updateOne({ _id: userId }, { $set: { status: 'suspended' } });
    await TenantModel.updateOne({ _id: tenantId }, { $set: { 'commercial.seats': 1 } });
    await UserModel.create({
      tenantId,
      name: 'Other admin',
      email: 'other@client.test',
      role: 'tenant_admin',
    });
    await expect(operate('reactivate')).rejects.toThrow('seats');
    expect((await UserModel.findById(userId))?.status).toBe('suspended');
  });
  it('rejects workspace admins, forged platform flags, and suspended platform owners', async () => {
    await expect(
      runWithContext(
        { ...actor, tenantId: new Types.ObjectId(tenantId), userId: new Types.ObjectId(userId) },
        () => manageTenantAccount({ tenantId, userId, operation: 'reset-link', reason: 'Test' }),
      ),
    ).rejects.toThrow('platform owner');
    await UserModel.updateOne({ _id: actor.userId }, { $set: { status: 'suspended' } });
    await expect(operate('reset-link')).rejects.toThrow('platform owner');
    expect(await EmailOutboxModel.countDocuments()).toBe(0);
  });
  it('rejects mismatched tenant/account, non-admin, deleted account and invalid ids', async () => {
    await expect(operate('reset-link', { tenantId: String(actor.tenantId) })).rejects.toThrow(
      'not found',
    );
    await expect(operate('reset-link', { userId: 'invalid' })).rejects.toThrow('valid');
    await UserModel.updateOne({ _id: userId }, { $set: { role: 'agent' } });
    await expect(operate('reset-link')).rejects.toThrow('not found');
    await UserModel.updateOne(
      { _id: userId },
      { $set: { role: 'tenant_admin', deletedAt: new Date() } },
    );
    await expect(operate('reset-link')).rejects.toThrow('not found');
  });
  it('rejects inappropriate account actions and suspended workspaces', async () => {
    await expect(operate('reactivate')).rejects.toThrow('Only suspended');
    await expect(operate('resend-invitation')).rejects.toThrow('pending trial');
    await UserModel.updateOne({ _id: userId }, { $set: { status: 'suspended' } });
    await expect(operate('reset-link')).rejects.toThrow('Reactivate');
    await TenantModel.updateOne({ _id: tenantId }, { $set: { status: 'suspended' } });
    await expect(operate('reactivate')).rejects.toThrow('workspace is suspended');
  });
  it('rolls back issued tokens and audit when outbound email is disabled', async () => {
    await EmailSettingsModel.updateMany({}, { $set: { 'outbound.enabled': false } });
    await expect(operate('reset-link')).rejects.toThrow('could not be queued');
    expect(await PasswordResetModel.countDocuments()).toBe(0);
    expect(await AuditLogModel.countDocuments()).toBe(0);
    const app = await invite();
    await expect(operate('resend-invitation')).rejects.toThrow('could not be queued');
    expect(
      (await TrialApplicationModel.findById(app._id).select('+activationTokenHash'))
        ?.activationTokenHash,
    ).toBe('old-token');
  });
  it('limits repeated reset and invitation sends and requires a reason', async () => {
    await expect(operate('reset-link', { reason: '' })).rejects.toThrow('reason');
    for (let i = 0; i < 3; i++) await operate('reset-link');
    await expect(operate('reset-link')).rejects.toThrow('Three reset links');
    await invite();
    await operate('resend-invitation');
    await expect(operate('resend-invitation')).rejects.toThrow('recently');
    expect(await EmailOutboxModel.countDocuments()).toBe(4);
  });
});
