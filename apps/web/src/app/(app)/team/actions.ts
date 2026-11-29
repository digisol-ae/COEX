'use server';
import { asUser, requirePermission } from '@/lib/session';
import {
  memberOverview,
  type MemberOverview,
  type MemberOverviewScope,
} from '@/modules/core/services/member-overview.service';
export async function memberOverviewAction(
  id: string,
  scope?: MemberOverviewScope,
): Promise<{ data?: MemberOverview; error?: string }> {
  const actor = await requirePermission(
    scope?.source === 'overview' ? 'task.read.own' : 'user.read',
  );
  try {
    return { data: await asUser(actor, () => memberOverview(id, scope)) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not load this member.' };
  }
}
