'use client';

import { useActionState, useState } from 'react';
import { Button, Field, Input, Notice } from '@/components/ui';
import { SettingsDrawer } from '@/components/ui/settings-drawer';
import { ProjectFields } from '@/components/tasks/project-fields';
import {
  ProjectTeamSelect,
  type ProjectTeamChoice,
} from '@/components/tasks/project-assignment-select';
import { useToast } from '@/components/ui/toast';
import { createSpaceAction, type TaskFormState } from '../tasks/actions';

const initialState: TaskFormState = {};

export function NewSpacePanel({
  customers,
  users,
  teams,
}: {
  customers: { id: string; name: string }[];
  users: { id: string; name: string }[];
  teams?: ProjectTeamChoice[];
}) {
  const [open, setOpen] = useState(false);
  const { showToast } = useToast();
  const [state, formAction, pending] = useActionState(
    async (previous: TaskFormState, formData: FormData) => {
      const result = await createSpaceAction(previous, formData);
      if (result.saved) {
        setOpen(false);
        showToast('Project created.');
      }
      return result;
    },
    initialState,
  );

  return (
    <>
      <Button onClick={() => setOpen(true)} aria-haspopup="dialog">
        Add project
      </Button>
      {open && (
        <SettingsDrawer title="New project" open={open} onClose={() => setOpen(false)}>
          <form
            action={formAction}
            onReset={(event) => event.preventDefault()}
            className="space-y-3"
          >
            {teams && <ProjectTeamSelect teams={teams} />}
            <ProjectFields users={users} customers={customers} />
            <Field label="Folders" hint="Optional, separated by commas.">
              <Input name="folders" placeholder="Discovery, Design, Development, Testing" />
            </Field>
            {state.error ? <Notice tone="alert">{state.error}</Notice> : null}

            <div className="flex gap-2">
              <Button type="submit" disabled={pending}>
                {pending ? 'Creating…' : 'Create project'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </SettingsDrawer>
      )}
    </>
  );
}
