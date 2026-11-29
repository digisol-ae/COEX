'use server';

import { revalidatePath } from 'next/cache';
import { asUser, requireUserAdministrator } from '@/lib/session';
import {
  createUser,
  resetPassword,
  setUserStatus,
  updateUserAccess,
  updateUserRole,
} from '@/modules/core/services/user.service';
import {
  PERMISSIONS,
  STAFF_ROLES,
  type Permission,
  type Role,
} from '@coex/shared/core/permissions';

export interface UserFormState {
  error?: string;
  createdPassword?: string;
  createdEmail?: string;
  message?: string;
  /** Whether the person was emailed that their password was reset. */
  notified?: boolean;
}

function toRole(value: FormDataEntryValue | null): Role {
  const role = String(value ?? '');

  if (!(STAFF_ROLES as readonly string[]).includes(role)) {
    throw new Error('Unknown role.');
  }

  return role as Role;
}

export async function createUserAction(
  _previous: UserFormState,
  formData: FormData,
): Promise<UserFormState> {
  const actor = await requireUserAdministrator();

  try {
    const email = String(formData.get('email') ?? '');

    const { password } = await asUser(actor, () =>
      createUser({
        name: String(formData.get('name') ?? ''),
        email,
        title: String(formData.get('title') ?? ''),
        role: toRole(formData.get('role')),
      }),
    );

    revalidatePath('/setup/members');
    revalidatePath('/setup/client-accounts');
    revalidatePath('/security/users');

    return { createdPassword: password, createdEmail: email };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not create the user.' };
  }
}

export async function changeRoleAction(formData: FormData): Promise<void> {
  const actor = await requireUserAdministrator();

  await asUser(actor, () =>
    updateUserRole(String(formData.get('userId') ?? ''), toRole(formData.get('role'))),
  );

  revalidatePath('/setup/members');
  revalidatePath('/setup/client-accounts');
  revalidatePath('/security/users');
}

export async function toggleStatusAction(formData: FormData): Promise<void> {
  const actor = await requireUserAdministrator();
  const status = String(formData.get('status') ?? '') === 'active' ? 'suspended' : 'active';

  await asUser(actor, () => setUserStatus(String(formData.get('userId') ?? ''), status));

  revalidatePath('/setup/members');
  revalidatePath('/setup/client-accounts');
  revalidatePath('/security/users');
}

export async function resetPasswordAction(
  _previous: UserFormState,
  formData: FormData,
): Promise<UserFormState> {
  const actor = await requireUserAdministrator();

  try {
    const { password, notified } = await asUser(actor, () =>
      resetPassword(String(formData.get('userId') ?? ''), {
        notify: formData.get('notify') === 'on',
      }),
    );

    revalidatePath('/setup/members');
    revalidatePath('/setup/client-accounts');
    revalidatePath('/security/users');

    return {
      createdPassword: password,
      createdEmail: String(formData.get('email') ?? ''),
      notified,
      message:
        formData.get('notify') === 'on' && !notified
          ? 'The email could not be queued: sending is off in Setup, Email.'
          : undefined,
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not reset the password.' };
  }
}

/**
 * Each permission arrives as `perm_<id>` set to `allow`, `deny`, or left as the role's own
 * default when the field is absent, which the three-way radio group in the editor guarantees is
 * always one of exactly those.
 */
export async function updateUserAccessAction(
  _previous: UserFormState,
  formData: FormData,
): Promise<UserFormState> {
  const actor = await requireUserAdministrator();
  const userId = String(formData.get('userId') ?? '');

  const grants: Permission[] = [];
  const denials: Permission[] = [];

  for (const permission of PERMISSIONS) {
    const choice = formData.get(`perm_${permission}`);
    if (choice === 'allow') grants.push(permission);
    else if (choice === 'deny') denials.push(permission);
  }

  try {
    await asUser(actor, () => updateUserAccess(userId, { grants, denials }));
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not save access.' };
  }

  revalidatePath('/setup/members');
  revalidatePath('/setup/client-accounts');
  revalidatePath('/security/users');
  return { message: 'Access updated.' };
}
