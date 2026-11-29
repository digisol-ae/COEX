'use server';
import { revalidatePath } from 'next/cache';
import { asUser, requirePermission } from '@/lib/session';
import { setMyFocus } from '@/modules/tasks/services/desk-focus.service';

export async function setMyFocusAction(
  kind: 'task' | 'project',
  id: string,
  selected: boolean,
): Promise<{ error?: string }> {
  const user = await requirePermission('task.read.own');
  try {
    await asUser(user, () => setMyFocus(kind, id, selected));
    revalidatePath('/', 'layout');
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not update My Desk.' };
  }
}
