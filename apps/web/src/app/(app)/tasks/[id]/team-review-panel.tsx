'use client';
import { SearchSelect } from '@/components/ui/search-select';

import { useActionState } from 'react';
import { Button, Notice } from '@/components/ui';
import { teamReviewAction } from '../../requests/actions';
export function TeamReviewPanel({
  taskId,
  options,
  requestId,
  canRefresh,
  canComplete,
  pending,
}: {
  taskId: string;
  options: { id: string; name: string; reviewer: string | null }[];
  requestId: string;
  canRefresh: boolean;
  canComplete: boolean;
  pending: boolean;
}) {
  const [state, action, saving] = useActionState(
    teamReviewAction,
    {} as { error?: string; message?: string },
  );
  return (
    <div className="space-y-3">
      {pending && (
        <p className="text-sm">
          A team review is pending. The assigned reviewer sees it in Approvals.
        </p>
      )}
      {canComplete && (
        <form action={action}>
          <input type="hidden" name="taskId" value={taskId} />
          <input type="hidden" name="requestId" value={requestId} />
          <input type="hidden" name="operation" value="complete" />
          <Button type="submit" disabled={saving}>
            Mark reviewed
          </Button>
        </form>
      )}
      {(!pending || canRefresh) && options.length > 0 && (
        <form
          action={action}
          onReset={(event) => event.preventDefault()}
          className="flex flex-wrap gap-3"
        >
          <input type="hidden" name="taskId" value={taskId} />
          <input type="hidden" name="requestId" value={requestId} />
          <SearchSelect
            required
            name="teamId"
            aria-label="Review team"
            className="max-w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2"
          >
            <option value="">Choose the team for this work</option>
            {options.map((team) => (
              <option key={team.id} value={team.id} disabled={!team.reviewer}>
                {team.name} · {team.reviewer ?? 'No eligible primary or backup'}
              </option>
            ))}
          </SearchSelect>
          <Button type="submit" disabled={saving}>
            {pending ? 'Refresh reviewer' : 'Request team review'}
          </Button>
        </form>
      )}
      {options.length > 0 && options.every((team) => !team.reviewer) && (
        <p className="text-sm">
          No independent reviewer is available. Ask an administrator to configure a primary or
          backup manager with access to this work.
        </p>
      )}
      {state.error && <Notice tone="alert">{state.error}</Notice>}
      {state.message && <Notice tone="ok">{state.message}</Notice>}
    </div>
  );
}
