'use server';

import { revalidatePath } from 'next/cache';
import { asUser, requirePermission } from '@/lib/session';
import { saveTeam, updateTeamProfile } from '@/modules/core/services/team.service';

export interface TeamFormState {
  error?: string;
  message?: string;
}
export async function saveTeamAction(
  _previous: TeamFormState,
  form: FormData,
): Promise<TeamFormState> {
  const actor = await requirePermission('user.manage');
  try {
    await asUser(actor, () =>
      saveTeam({
        id: String(form.get('id') ?? '') || undefined,
        revision: form.has('revision') ? Number(form.get('revision')) : undefined,
        name: String(form.get('name') ?? ''),
        description: String(form.get('description') ?? ''),
        department: String(form.get('department') ?? ''),
        status: String(form.get('status')) as 'draft' | 'active' | 'archived',
        memberIds: form.getAll('memberIds').map(String),
        captainIds: form.getAll('captainIds').map(String),
        managerIds: form.getAll('managerIds').map(String),
        primaryManagerId: String(form.get('primaryManagerId') ?? ''),
        backupManagerId: String(form.get('backupManagerId') ?? ''),
        endDate: String(form.get('endDate') ?? ''),
      }),
    );
    revalidatePath('/teams');
    revalidatePath('/team');
    return { message: 'Team saved.' };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not save the team.' };
  }
}
export async function updateTeamProfileAction(
  _previous: TeamFormState,
  form: FormData,
): Promise<TeamFormState> {
  const actor = await requirePermission('user.manage');
  try {
    await asUser(actor, () =>
      updateTeamProfile({
        userId: String(form.get('userId')),
        version: Number(form.get('version')),
        userLevel: String(form.get('userLevel')) as 'member' | 'senior',
        title: String(form.get('title') ?? ''),
        primaryTeamId: String(form.get('primaryTeamId') ?? ''),
      }),
    );
    revalidatePath('/teams');
    revalidatePath('/team');
    return { message: 'Profile saved.' };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not save the profile.' };
  }
}

export async function assignProjectTeamsAction(
  _previous: TeamFormState,
  form: FormData,
): Promise<TeamFormState> {
  const actor = await requirePermission('user.manage');
  try {
    const { assignProjectTeams } = await import('@/modules/tasks/services/project-team.service');
    await asUser(actor, () =>
      assignProjectTeams(
        String(form.get('projectId')),
        Number(form.get('revision')),
        form.getAll('teamIds').map(String),
      ),
    );
    revalidatePath('/', 'layout');
    return { message: 'Project teams saved.' };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Could not assign project teams.' };
  }
}
