import { assertStaffSeat, lockSubscription } from './subscription.service';
import { randomBytes } from 'node:crypto';
import { connectToDatabase } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import { repository } from '@/lib/repository';
import { getContext } from '@/lib/tenant-context';
import { toObjectId } from '@/lib/ids';
import { UserModel } from '@coex/shared/core/models/user.model';
import { recordAudit, changedFields } from './audit.service';
import { revokeAllSessionsForUser } from './session.service';
import { notifyPasswordSetByAdmin } from './password-reset.service';
import { requirePlatformAdministrator } from './platform-access.service';
import type { Role, Permission } from '@coex/shared/core/permissions';
import { permissionsFor, PERMISSIONS, STAFF_ROLES } from '@coex/shared/core/permissions';

/**
 * User administration inside one tenant.
 *
 * Every function here runs inside a request context, so the repository scopes each query to the
 * signed in tenant. A tenant administrator cannot reach another tenant's users even by guessing an
 * identifier, because the identifier alone never satisfies the filter.
 */

const users = () => repository(UserModel);

/** Recheck the stored actor, including suspensions and revoked permissions, at the service boundary. */
async function requireUserAdministrator() {
  await connectToDatabase();
  const context = getContext();
  const actor = await UserModel.findOne({ _id: context.userId, deletedAt: null, status: 'active' });
  if (
    !actor ||
    actor.mustChangePassword ||
    !['platform_admin', 'tenant_admin'].includes(actor.role) ||
    !permissionsFor(actor).has('user.manage') ||
    (actor.role === 'platform_admin'
      ? !context.isPlatformAdmin
      : String(actor.tenantId) !== String(context.tenantId))
  )
    throw new Error('A workspace administrator must manage accounts and access.');
}

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: string;
  lastSignedInAt: Date | null;
  createdAt: Date;
  permissionGrants: string[];
  permissionDenials: string[];
}

export async function listUsers(
  options: { kind?: 'staff' | 'customers' } = {},
): Promise<UserSummary[]> {
  await requireUserAdministrator();

  const found = await users()
    .find({ role: options.kind === 'customers' ? 'client_contact' : { $in: [...STAFF_ROLES] } })
    .select('name email role status lastSignedInAt createdAt permissionGrants permissionDenials')
    .sort({ createdAt: 1 });

  return found.map((user) => ({
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role as Role,
    status: user.status,
    lastSignedInAt: user.lastSignedInAt ?? null,
    createdAt: user.createdAt,
    permissionGrants: user.permissionGrants ?? [],
    permissionDenials: user.permissionDenials ?? [],
  }));
}

export interface CreateUserInput {
  name: string;
  email: string;
  role: Role;
  title?: string;
}

/** Returns the generated password once, for the administrator to pass on. */
export async function createUser(input: CreateUserInput): Promise<{ password: string }> {
  await requireUserAdministrator();
  if (input.role === 'platform_admin') await requirePlatformAdministrator();
  await connectToDatabase();

  const email = input.email.trim().toLowerCase();
  const existing = await users().findOne({ email });

  if (existing) {
    throw new Error('A user with that email already exists in this tenant.');
  }

  const password = randomBytes(9).toString('base64url');

  const database = await connectToDatabase();
  const tenantId = getContext().tenantId;
  const passwordHash = await hashPassword(password);
  const created = await database.connection.transaction(async (session) => {
    if (input.role !== 'client_contact') await assertStaffSeat(String(tenantId), session);
    const [user] = await UserModel.create(
      [
        {
          tenantId,
          name: input.name.trim(),
          email,
          title: input.title?.trim() || null,
          role: input.role,
          passwordHash,
          mustChangePassword: true,
          status: 'active',
        },
      ],
      { session },
    );
    return user;
  });

  await recordAudit({
    action: 'user.created',
    entityType: 'User',
    entityId: created._id,
    after: { name: created.name, email: created.email, role: created.role },
  });

  return { password };
}

export async function updateUserRole(userId: string, role: Role): Promise<void> {
  await requireUserAdministrator();
  await connectToDatabase();

  const before = await users().findById(userId);
  if (!before) throw new Error('User not found.');

  if (before.role === 'platform_admin' || role === 'platform_admin')
    await requirePlatformAdministrator();

  if ((before.role === 'client_contact') !== (role === 'client_contact'))
    throw new Error(
      'Customer portal accounts and Worktello staff accounts are managed separately.',
    );

  const after = await users().updateOne({ _id: before._id }, { $set: { role } });
  if (!after) throw new Error('User not found.');

  await recordAudit({
    action: 'user.role_changed',
    entityType: 'User',
    entityId: before._id,
    ...changedFields({ role: before.role }, { role: after.role }),
  });
}

/**
 * Per-user overrides on top of the role.
 *
 * A grant adds a permission the role would not otherwise carry; a denial removes one the role
 * would otherwise carry, and a denial always wins if a permission somehow ends up in both lists.
 * This is how "sees only CRM and Products, and nothing else but their own password reset" gets
 * built without inventing a role for one person: deny everything the role grants beyond that,
 * rather than starting a new role that only one person will ever have.
 */
export async function updateUserAccess(
  userId: string,
  input: { grants: Permission[]; denials: Permission[] },
): Promise<void> {
  await requireUserAdministrator();
  await connectToDatabase();

  const before = await users().findById(userId);
  if (!before) throw new Error('User not found.');
  if (before.role === 'client_contact')
    throw new Error(
      'Customer portal access is managed separately from Worktello staff permissions.',
    );

  const previousPayroll = [...before.permissionGrants, ...before.permissionDenials]
    .filter((p) => p.startsWith('payroll.'))
    .sort();
  const nextPayroll = [...input.grants, ...input.denials]
    .filter((p) => p.startsWith('payroll.'))
    .sort();
  if (JSON.stringify(previousPayroll) !== JSON.stringify(nextPayroll))
    await requirePlatformAdministrator();
  const valid = new Set<string>(PERMISSIONS);
  const grants = input.grants.filter((permission) => valid.has(permission));
  const denials = input.denials.filter((permission) => valid.has(permission));

  await users().updateOne(
    { _id: before._id },
    { $set: { permissionGrants: grants, permissionDenials: denials } },
  );

  await recordAudit({
    action: 'user.access_changed',
    entityType: 'User',
    entityId: before._id,
    before: {
      permissionGrants: before.permissionGrants,
      permissionDenials: before.permissionDenials,
    },
    after: { permissionGrants: grants, permissionDenials: denials },
  });
}

export async function setUserStatus(userId: string, status: 'active' | 'suspended'): Promise<void> {
  await requireUserAdministrator();
  await connectToDatabase();

  const database = await connectToDatabase();
  const tenantId = getContext().tenantId;
  const before = await database.connection.transaction(async (session) => {
    // Suspension also takes the lock so capacity cannot race a plan downgrade.
    await lockSubscription(String(tenantId), session);
    const user = await UserModel.findOne({ _id: userId, tenantId, deletedAt: null }).session(
      session,
    );
    if (!user) throw new Error('User not found.');
    if (status === 'active' && user.status === 'suspended' && user.role !== 'client_contact')
      await assertStaffSeat(String(tenantId), session);
    await UserModel.updateOne({ _id: user._id, tenantId }, { $set: { status } }, { session });
    return user;
  });

  // A suspended account must lose its open sessions immediately, otherwise suspension only takes
  // effect when the cookie happens to expire.
  if (status === 'suspended') {
    await revokeAllSessionsForUser(before._id);
  }

  await recordAudit({
    action: status === 'suspended' ? 'user.suspended' : 'user.reactivated',
    entityType: 'User',
    entityId: before._id,
    ...changedFields({ status: before.status }, { status }),
  });
}

export async function resetPassword(
  userId: string,
  options: { notify?: boolean } = {},
): Promise<{ password: string; notified: boolean }> {
  await requireUserAdministrator();
  await connectToDatabase();

  const user = await users().findById(userId);
  if (!user) throw new Error('User not found.');

  const password = randomBytes(9).toString('base64url');

  await users().updateOne(
    { _id: user._id },
    { $set: { passwordHash: await hashPassword(password), mustChangePassword: true } },
  );

  await revokeAllSessionsForUser(user._id);

  let notified = false;
  if (options.notify) {
    const admin = await users().findById(String(getContext().userId)).select('name');
    notified = await notifyPasswordSetByAdmin(user, admin?.name ?? 'An administrator');
  }

  await recordAudit({
    action: 'user.password_reset',
    entityType: 'User',
    entityId: user._id,
    after: { notified },
  });

  return { password, notified };
}

/** The signed-in person's menu order; empty means the standard order. */
export async function getNavigationOrder(): Promise<string[]> {
  await connectToDatabase();
  const user = await users().findById(String(getContext().userId)).select('navigationOrder');
  return user?.navigationOrder ?? [];
}

/**
 * Saves the signed-in person's menu order. Only ever their own: this reorders what they can
 * already see and grants nothing, so it needs no permission beyond being signed in.
 */
export async function saveNavigationOrder(order: string[]): Promise<void> {
  await connectToDatabase();
  const clean = [...new Set(order.map((id) => id.trim()).filter(Boolean))].slice(0, 30);
  if (clean.some((id) => id.length > 40)) throw new Error('That menu order is not valid.');
  await users().updateOne(
    { _id: toObjectId(String(getContext().userId)) },
    { $set: { navigationOrder: clean } },
  );
}

/** The signed-in person's own ticket list order (ticket ids); empty means the normal order. */
export async function getTicketOrder(): Promise<string[]> {
  await connectToDatabase();
  const user = await users().findById(String(getContext().userId)).select('ticketOrder');
  return user?.ticketOrder ?? [];
}

/** Saves the signed-in person's ticket order. Only ever their own, and it grants nothing. */
export async function saveTicketOrder(order: string[]): Promise<void> {
  await connectToDatabase();
  const clean = [...new Set(order.map((id) => id.trim()).filter(Boolean))].slice(0, 1000);
  if (clean.some((id) => !/^[0-9a-f]{24}$/i.test(id))) {
    throw new Error('That ticket order is not valid.');
  }
  await users().updateOne(
    { _id: toObjectId(String(getContext().userId)) },
    { $set: { ticketOrder: clean } },
  );
}

/** Saves the signed-in person's colour theme. Only ever their own, like the menu order. */
export async function saveTheme(theme: string): Promise<void> {
  if (!['sunset', 'light', 'dark'].includes(theme)) throw new Error('That theme does not exist.');
  await connectToDatabase();
  await users().updateOne({ _id: toObjectId(String(getContext().userId)) }, { $set: { theme } });
}

export interface MyProfile {
  name: string;
  title: string | null;
  email: string;
  hasPassword: boolean;
}

/** The signed-in person's own details, for the profile page. */
export async function getMyProfile(): Promise<MyProfile> {
  await connectToDatabase();
  const user = await users()
    .findById(String(getContext().userId))
    .select('name title email +passwordHash');
  if (!user) throw new Error('Account not found.');
  return {
    name: user.name,
    title: user.title ?? null,
    email: user.email,
    hasPassword: Boolean(user.passwordHash),
  };
}

/**
 * A person edits their own name and job title. Email is the sign-in identity, so only an
 * administrator changes it; role and access are never self-service.
 */
export async function updateMyProfile(input: { name: string; title: string }): Promise<void> {
  await connectToDatabase();
  const name = input.name.trim();
  const title = input.title.trim() || null;
  if (!name) throw new Error('Your name cannot be empty.');
  if (name.length > 120 || (title?.length ?? 0) > 120) {
    throw new Error('Keep your name and title under 120 characters.');
  }

  const before = await users().findById(String(getContext().userId)).select('name title');
  if (!before) throw new Error('Account not found.');

  await users().updateOne({ _id: before._id }, { $set: { name, title } });

  const diff = changedFields({ name: before.name, title: before.title ?? null }, { name, title });
  await recordAudit({
    action: 'user.profile_updated',
    entityType: 'User',
    entityId: before._id,
    before: diff.before,
    after: diff.after,
  });
}

/** Records that the signed-in person understood the What's new up to this release. */
export async function acknowledgeReleaseNotes(releaseId: string): Promise<void> {
  await connectToDatabase();
  await users().updateOne(
    { _id: toObjectId(String(getContext().userId)) },
    { $set: { releaseNotesSeen: releaseId.slice(0, 40) } },
  );
}
