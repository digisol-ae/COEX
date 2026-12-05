'use client';
import { useTransition } from 'react';
import { IconButton } from '@/components/ui/icon-button';
import { useToast } from '@/components/ui/toast';
import { commitTodayAction } from '../team/overview/today-actions';

export function AddToToday({ taskId }: { taskId: string }) {
  const [pending, start] = useTransition();
  const { showToast } = useToast();
  return (
    <IconButton
      icon="add"
      label="Add to today's commitments"
      className="!h-11 !w-11"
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
    />
  );
}
