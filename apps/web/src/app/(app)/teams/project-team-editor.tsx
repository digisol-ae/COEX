'use client';
import { useActionState } from 'react';
import { Button, Notice } from '@/components/ui';
import { assignProjectTeamsAction, type TeamFormState } from './actions';
import { ProjectTeamSelect } from '@/components/tasks/project-assignment-select';
import { useToast } from '@/components/ui/toast';
export function ProjectTeamEditor({
  project,
  teams,
  embedded = false,
}: {
  project: { id: string; name: string; teamIds: string[]; revision: number; private: boolean };
  teams: { id: string; name: string; status: string; expired: boolean }[];
  embedded?: boolean;
}) {
  const { showToast } = useToast();
  const [state, action, pending] = useActionState(
    async (previous: TeamFormState, form: FormData) => {
      const result = await assignProjectTeamsAction(previous, form);
      if (result.message) showToast('Assigned teams saved.');
      return result;
    },
    {} as TeamFormState,
  );
  const Container = embedded ? 'section' : 'details';
  return (
    <Container className="rounded-lg border border-[var(--color-line)] p-4">
      {!embedded && (
        <summary className="cursor-pointer font-medium">
          {project.name} · {project.private ? 'Private members' : 'Open within scope'} ·{' '}
          {project.teamIds.length
            ? `${project.teamIds.length} team${project.teamIds.length === 1 ? '' : 's'}`
            : 'Existing workspace access'}
        </summary>
      )}
      <form action={action} onReset={(event) => event.preventDefault()} className="mt-3 space-y-3">
        <input type="hidden" name="projectId" value={project.id} />
        <input type="hidden" name="revision" value={project.revision} />
        <ProjectTeamSelect teams={teams} initial={project.teamIds} />
        {state.error && <Notice tone="alert">{state.error}</Notice>}
        {state.message && <Notice tone="ok">{state.message}</Notice>}
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save project teams'}
        </Button>
      </form>
    </Container>
  );
}
