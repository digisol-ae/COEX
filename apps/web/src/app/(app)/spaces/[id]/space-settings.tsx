'use client';
import { SettingsButton } from '@/components/ui/settings-icon';
import { SettingsDrawer } from '@/components/ui/settings-drawer';
import { ProjectFields } from '@/components/tasks/project-fields';

import { useActionState, useState } from 'react';
import { Button, Notice } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { updateSpaceAction, type TaskFormState } from '../../tasks/actions';
import { ArchiveSpace } from './archive-space';
import { ProjectTeamEditor } from '../../teams/project-team-editor';

const initialState: TaskFormState = {};

export function SpaceSettings({
  space,
  users,
  customers,
  teamAssignment,
  teams = [],
}: {
  space: {
    id: string;
    name: string;
    description: string | null;
    dueDate?: string | null;
    memberIds: string[];
    teamScoped?: boolean;
    statuses: { name: string; isClosed: boolean }[];
    organisationId: string | null;
  };
  users: { id: string; name: string }[];
  customers: { id: string; name: string }[];
  teamAssignment?: {
    id: string;
    name: string;
    teamIds: string[];
    revision: number;
    private: boolean;
  };
  teams?: { id: string; name: string; status: string; expired: boolean }[];
}) {
  const [open, setOpen] = useState(false);
  const { showToast } = useToast();
  const [state, action, pending] = useActionState(
    async (previous: TaskFormState, formData: FormData) => {
      const result = await updateSpaceAction(previous, formData);
      if (result.saved) {
        setOpen(false);
        showToast('Project saved.');
      }
      return result;
    },
    initialState,
  );
  if (!open)
    return (
      <SettingsButton
        label="Project settings"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="ml-3"
      />
    );
  return (
    <SettingsDrawer title="Project settings" open={open} onClose={() => setOpen(false)}>
      {teamAssignment && (
        <div className="mb-5">
          <ProjectTeamEditor
            key={`${teamAssignment.id}-${teamAssignment.revision}`}
            project={teamAssignment}
            teams={teams}
            embedded
          />
        </div>
      )}
      <form
        action={action}
        onReset={(event) => event.preventDefault()}
        className="w-full space-y-3 text-left"
      >
        <input type="hidden" name="id" value={space.id} />
        <ProjectFields initial={space} users={users} customers={customers} />
        {state.error ? <Notice tone="alert">{state.error}</Notice> : null}
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving' : 'Save settings'}
          </Button>
        </div>
        <ArchiveSpace spaceId={space.id} spaceName={space.name} />
      </form>
    </SettingsDrawer>
  );
}
