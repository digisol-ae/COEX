'use server';
import { asUser, requirePermission } from '@/lib/session';
import { revalidatePath } from 'next/cache';
import { saveApprovalPolicy } from '@/modules/payroll/services/approval-policy.service';
export async function savePolicyAction(
  _previous: { error?: string; message?: string },
  form: FormData,
) {
  const actor = await requirePermission('payroll.settings');
  try {
    await asUser(actor, () =>
      saveApprovalPolicy({
        kind: String(form.get('kind')),
        teamId: String(form.get('teamId') ?? ''),
        primaryUserId: String(form.get('primaryUserId')),
        backupUserId: String(form.get('backupUserId') ?? ''),
        enabled: form.get('enabled') === 'on',
        revision: form.has('revision') ? Number(form.get('revision')) : undefined,
      }),
    );
    revalidatePath('/approval-policies');
    revalidatePath('/approvals');
    return {
      message:
        'Policy saved. Pending requests keep their route until explicitly refreshed; payroll runs must be recalculated.',
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not save policy.' };
  }
}
