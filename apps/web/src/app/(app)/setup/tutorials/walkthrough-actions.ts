'use server';
import { revalidatePath } from 'next/cache';
import { asUser, requireStaffUser } from '@/lib/session';
import {
  saveWalkthroughProgress,
  saveWalkthroughDraft,
  publishWalkthrough,
  setWalkthroughEnabled,
} from '@/modules/tutorials/walkthrough.service';

export async function walkthroughProgressAction(
  input: Parameters<typeof saveWalkthroughProgress>[0],
) {
  const user = await requireStaffUser();
  try {
    await asUser(user, () => saveWalkthroughProgress(input));
    return { saved: true };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Could not save walkthrough progress.',
    };
  }
}
export async function manageWalkthroughAction(
  _state: { error?: string; message?: string },
  form: FormData,
): Promise<{ error?: string; message?: string }> {
  const user = await requireStaffUser();
  try {
    const id = String(form.get('id') ?? ''),
      operation = String(form.get('operation') ?? '');
    await asUser(user, async () => {
      if (operation === 'availability')
        await setWalkthroughEnabled(id, form.get('enabled') === 'on');
      else if (operation === 'draft')
        await saveWalkthroughDraft(
          id,
          JSON.parse(String(form.get('content') ?? '')),
          Number(form.get('revision')),
        );
      else if (operation === 'publish')
        await publishWalkthrough(id, Number(form.get('revision')), form.get('major') === 'on');
      else throw new Error('Unknown walkthrough operation.');
    });
    revalidatePath('/', 'layout');
    return {
      message:
        operation === 'publish'
          ? 'Walkthrough published.'
          : operation === 'draft'
            ? 'Draft saved. Preview it before publishing.'
            : 'Workspace availability saved.',
    };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Could not save walkthrough settings.',
    };
  }
}
