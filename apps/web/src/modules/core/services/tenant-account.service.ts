import { createHash, randomBytes } from 'node:crypto';
import { Types } from 'mongoose';
import { UserModel } from '@coex/shared/core/models/user.model';
import { TenantModel } from '@coex/shared/core/models/tenant.model';
import { PasswordResetModel } from '@coex/shared/core/models/password-reset.model';
import { TrialApplicationModel } from '@coex/shared/core/models/trial-application.model';
import { PlatformSettingsModel } from '@coex/shared/core/models/platform-settings.model';
import { connectToDatabase } from '@/lib/db';
import { getContext, runWithContext } from '@/lib/tenant-context';
import { requirePlatformAdministrator } from './platform-access.service';
import { appBaseUrl, queueEmail } from './email.service';
import { recordAudit } from './audit.service';
import { assertStaffSeat } from './subscription.service';

export interface WorkspaceAdministrator {
  id: string;
  name: string;
  email: string;
  status: string;
  canResendInvitation: boolean;
}

/** No single owner is recorded: expose actual workspace administrators, never guess one. */
export async function listWorkspaceAdministrators(
  tenantId: string,
): Promise<WorkspaceAdministrator[]> {
  await requirePlatformAdministrator();
  const accounts = await UserModel.find({ tenantId, role: 'tenant_admin', deletedAt: null })
    .select('name email status')
    .sort({ createdAt: 1 });
  const pending = await TrialApplicationModel.find({
    tenantId,
    status: 'approved',
    activatedAt: null,
  }).select('userId');
  const pendingIds = new Set(pending.map((app) => String(app.userId)));
  return accounts.map((account) => ({
    id: String(account._id),
    name: account.name,
    email: account.email,
    status: account.status,
    canResendInvitation: account.status === 'invited' && pendingIds.has(String(account._id)),
  }));
}

export type TenantAccountOperation = 'reset-link' | 'resend-invitation' | 'reactivate';

/** Explicit cross-workspace operation; normal member administration remains tenant-scoped. */
export async function manageTenantAccount(input: {
  tenantId: string;
  userId: string;
  operation: TenantAccountOperation;
  reason: string;
}): Promise<string> {
  await requirePlatformAdministrator();
  const context = getContext();
  if (![input.tenantId, input.userId].every((id) => /^[a-f0-9]{24}$/i.test(id)))
    throw new Error('Choose a valid workspace and administrator.');
  if (!['reset-link', 'resend-invitation', 'reactivate'].includes(input.operation))
    throw new Error('Unknown account action.');
  const reason = input.reason.trim();
  if (!reason || reason.length > 500) throw new Error('Enter a reason of at most 500 characters.');
  const database = await connectToDatabase();
  return database.connection.transaction(async (session) => {
    const tenant = await TenantModel.findOne({ _id: input.tenantId, deletedAt: null }).session(
      session,
    );
    if (!tenant) throw new Error('Workspace not found.');
    if (tenant.status !== 'active')
      throw new Error('The workspace is suspended. Review workspace access separately first.');
    // This write serialises repeated sends and reactivation against changes to the target account.
    const account = await UserModel.findOneAndUpdate(
      { _id: input.userId, tenantId: tenant._id, role: 'tenant_admin', deletedAt: null },
      { $set: { updatedAt: new Date() } },
      { session, returnDocument: 'after' },
    );
    if (!account) throw new Error('Workspace administrator not found. Refresh the workspace list.');
    const application = await TrialApplicationModel.findOne({
      tenantId: tenant._id,
      userId: account._id,
      status: 'approved',
      activatedAt: null,
    }).session(session);
    let message: string;
    const beforeStatus = account.status;
    if (input.operation === 'reactivate') {
      if (account.status !== 'suspended')
        throw new Error('Only suspended accounts can be reactivated.');
      await assertStaffSeat(input.tenantId, session);
      account.status = application ? 'invited' : 'active';
      await account.save({ session });
      message = application
        ? 'Account reactivated. Resend the invitation so they can finish activation.'
        : 'Account reactivated. You can send a password reset link if needed.';
    } else {
      const invitation = input.operation === 'resend-invitation';
      if (invitation && (account.status !== 'invited' || !application))
        throw new Error(
          'Only an administrator with a pending trial invitation can receive this activation link.',
        );
      if (!invitation && account.status !== 'active')
        throw new Error(
          'Reactivate suspended accounts or resend the invitation for invited accounts.',
        );
      const now = new Date();
      const recent = invitation
        ? application!.lastIssuedAt > new Date(now.getTime() - 60_000)
        : (await PasswordResetModel.countDocuments({
            userId: account._id,
            createdAt: { $gt: new Date(now.getTime() - 3_600_000) },
          }).session(session)) >= 3;
      if (recent)
        throw new Error(
          invitation
            ? 'An invitation was sent recently. Wait a minute before sending again.'
            : 'Three reset links were already issued this hour. Please try again later.',
        );
      const token = randomBytes(32).toString('base64url');
      const tokenHash = createHash('sha256').update(token).digest('hex');
      const expiresAt = new Date(now.getTime() + (invitation ? 48 : 24) * 3_600_000);
      if (invitation) {
        await TrialApplicationModel.updateOne(
          { _id: application!._id },
          {
            $set: {
              activationTokenHash: tokenHash,
              activationExpiresAt: expiresAt,
              lastIssuedAt: now,
            },
          },
          { session },
        );
      } else {
        await PasswordResetModel.create(
          [{ tenantId: tenant._id, userId: account._id, tokenHash, expiresAt }],
          { session },
        );
      }
      const settings = await PlatformSettingsModel.findOne({ key: 'platform' }).session(session);
      const senderTenantId = settings?.registrationEmailTenantId ?? context.tenantId;
      if (
        !(await TenantModel.exists({
          _id: senderTenantId,
          status: 'active',
          deletedAt: null,
        }).session(session))
      )
        throw new Error('Platform email workspace is unavailable.');
      const path = invitation ? '/register/activate' : '/reset-password';
      const queued = await runWithContext(
        { ...context, tenantId: new Types.ObjectId(String(senderTenantId)) },
        () =>
          queueEmail(
            {
              kind: invitation ? 'trial_registration' : 'password_reset',
              to: account.email,
              subject: invitation
                ? 'Activate your Worktello administrator account'
                : 'Choose your Worktello password',
              text: `Hello ${account.name},\n\nThe Worktello platform owner requested ${invitation ? 'activation' : 'a password reset'} for your administrator account at ${tenant.name}.\n\nChoose your password using this one-time link, valid for ${invitation ? 48 : 24} hours:\n\n${appBaseUrl()}${path}?token=${token}\n\n${invitation ? 'Then sign in at ' + appBaseUrl() + '/login?view=staff.' : 'Your current password stays unchanged until you use this link.'}\n\nIf you did not expect this, contact your administrator.`,
            },
            session,
          ),
      );
      if (!queued)
        throw new Error(
          'Email could not be queued. Enable outbound email in the platform email workspace.',
        );
      message = invitation
        ? 'Activation email queued.'
        : 'Password reset email queued. Their current password is unchanged.';
    }
    const audit = {
      action: `tenant.administrator_${input.operation.replaceAll('-', '_')}`,
      entityType: 'User',
      entityId: account._id,
      before: { status: beforeStatus },
      after: { tenantId: input.tenantId, email: account.email, status: account.status, reason },
    };
    await recordAudit(audit, session);
    if (String(context.tenantId) !== input.tenantId)
      await runWithContext({ ...context, tenantId: tenant._id }, () => recordAudit(audit, session));
    return message;
  });
}
