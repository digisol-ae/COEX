'use client';
import { useTransition } from 'react';
import { Icon } from '@/components/ui/icon-button';
import { deskStyles } from './desk-styles';
import { useToast } from '@/components/ui/toast';
import { commitTodayAction } from '../team/overview/today-actions';

export function AddToToday({ taskId }: { taskId: string }) {
  const [pending, start] = useTransition();
  const { showToast } = useToast();
  return (
    <button
      type="button"
      aria-label="Add to today's commitments"
      data-tooltip="Add to today's commitments"
      className={`has-tooltip ${deskStyles.iconAction}`}
      disabled={pending}
      onClick={() =>
        start(async () => {
          try {
            const result = await commitTodayAction(taskId);
            showToast(result.error ?? 'Added to today.', result.error ? 'alert' : 'ok');
          } catch {
            showToast('Could not add task. Try again.', 'alert');
          }
        })
      }
    >
      <Icon name="add" />
    </button>
  );
}
