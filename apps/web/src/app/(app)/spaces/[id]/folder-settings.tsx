'use client';
import { SearchSelect } from '@/components/ui/search-select';

import { SettingsButton } from '@/components/ui/settings-icon';
import { SettingsDrawer } from '@/components/ui/settings-drawer';

import { useActionState, useState, useTransition } from 'react';
import { Button, Field, Input, Notice } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { archiveFolderAction, saveFolderAction, type TaskFormState } from '../../tasks/actions';

const initialState: TaskFormState = {};

/**
 * The folder half of the same idea as Space settings: a gear icon beside the active folder opens
 * a small popup rather than a full page, and `saveFolderAction` already handled both rename and
 * membership before this existed. Only the trigger and the form were missing.
 */
export function FolderSettings({
  spaceId,
  folder,
  users,
  openTaskCount,
  onArchived,
}: {
  spaceId: string;
  folder: { id: string; name: string; description: string | null; memberIds: string[] };
  users: { id: string; name: string }[];
  openTaskCount: number;
  onArchived: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [archiving, startArchive] = useTransition();
  const { showToast } = useToast();
  const [state, action, pending] = useActionState(
    async (previous: TaskFormState, formData: FormData) => {
      const result = await saveFolderAction(previous, formData);
      if (result.saved) {
        setOpen(false);
        showToast('Folder saved.');
      }
      return result;
    },
    initialState,
  );

  function archive(withTasks: boolean) {
    const formData = new FormData();
    formData.set('id', folder.id);
    formData.set('spaceId', spaceId);
    formData.set('withTasks', withTasks ? 'yes' : 'no');

    startArchive(async () => {
      const result = await archiveFolderAction(formData);
      if (result.error) {
        setArchiveError(result.error);
        return;
      }
      setOpen(false);
      setConfirming(false);
      onArchived();
      showToast(withTasks ? 'Folder and its tasks archived.' : 'Folder archived.');
    });
  }

  if (!open) {
    return (
      <SettingsButton
        label="Folder settings"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      />
    );
  }

  return (
    <SettingsDrawer title="Folder settings" open={open} onClose={() => setOpen(false)}>
      <form action={action} className="w-full space-y-3 text-left">
        <input type="hidden" name="id" value={folder.id} />
        <input type="hidden" name="spaceId" value={spaceId} />

        <Field label="Folder name">
          <Input name="name" defaultValue={folder.name} required />
        </Field>

        <Field label="Description">
          <Input name="description" defaultValue={folder.description ?? ''} />
        </Field>

        <Field
          label="Private members"
          hint="Leave empty so everyone in the space can see this folder. Hold command to select several."
        >
          <SearchSelect
            searchable
            name="memberIds"
            multiple
            defaultValue={folder.memberIds}
            className="h-28 w-full rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] px-2 py-1.5 text-sm"
          >
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </SearchSelect>
        </Field>

        {state.error ? <Notice tone="alert">{state.error}</Notice> : null}

        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving' : 'Save folder'}
          </Button>
        </div>

        <div className="mt-5 border-t border-[var(--color-line)] pt-4">
          {confirming ? (
            <div className="space-y-2" role="group" aria-label="Archive this folder">
              <p className="text-sm text-[var(--color-ink)]">
                Archive <strong>{folder.name}</strong>? Nothing is deleted for good. Logged time is
                kept.
              </p>
              {archiveError ? <Notice tone="alert">{archiveError}</Notice> : null}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={archiving}
                  onClick={() => archive(false)}
                >
                  Archive folder, keep its tasks in the project
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={archiving}
                  onClick={() => archive(true)}
                >
                  Archive folder and its tasks ({openTaskCount} open)
                </Button>
                <Button type="button" variant="secondary" onClick={() => setConfirming(false)}>
                  Not now
                </Button>
              </div>
            </div>
          ) : (
            <Button type="button" variant="secondary" onClick={() => setConfirming(true)}>
              Archive or remove this folder…
            </Button>
          )}
        </div>
      </form>
    </SettingsDrawer>
  );
}
