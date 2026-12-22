'use client';
import { useState } from 'react';
import { IconButton, IconLink } from '@/components/ui/icon-button';
import { SearchSelect } from '@/components/ui/search-select';
import { CalendarInput } from '@/components/ui/calendar-input';
import { formatDate, formatTimestamp } from '@coex/shared/core/date-format';
import type { loadDailyCommitments } from '@/modules/tasks/services/daily-commitment.service';
import { manageTeamTaskAction, reviewTeamTaskAction, commitTodayAction } from './today-actions';

type Data = Awaited<ReturnType<typeof loadDailyCommitments>>;
type Task = Data['people'][number]['managementTasks'][number];
const field =
  'w-full rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] px-2 py-1 text-sm';
export function MemberTaskControls({
  person,
  data,
  run,
  pending,
}: {
  person: Data['people'][number];
  data: Data;
  run: (work: () => Promise<{ error?: string }>) => void;
  pending: boolean;
}) {
  const [editing, setEditing] = useState<Task | null>(null);
  const [filter, setFilter] = useState('open');
  const [taskId, setTaskId] = useState('');
  const tasks = (person.managementTasks ?? []).filter((task) =>
    filter === 'review' ? task.reviewPending : filter === 'overdue' ? task.overdue : !task.isClosed,
  );
  return (
    <section
      className="mt-4 space-y-3 border-t border-[var(--color-line)] pt-3"
      aria-label="Manage member tasks"
    >
      <div className="flex items-center gap-2">
        <h3 className="mr-auto text-sm font-semibold">Assigned work</h3>
        <SearchSelect
          aria-label="Assigned work filter"
          className={field + ' !w-auto'}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          <option value="open">Open</option>
          <option value="overdue">Overdue</option>
          <option value="review">Awaiting review</option>
        </SearchSelect>
        <IconButton
          icon="info"
          label="Review delivery separately from personal commitment completion. Reassigning keeps other assignees and the commitment history. Deadlines use office time."
        />
      </div>
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          run(async () => {
            const result = await commitTodayAction(taskId, person.id);
            if (!result.error) setTaskId('');
            return result;
          });
        }}
      >
        <SearchSelect
          searchable
          required
          aria-label="Task to assign to member"
          className={field}
          value={taskId}
          onChange={(event) => setTaskId(event.target.value)}
        >
          <option value="">Choose a task</option>
          {data.availableTasks.map((task) => (
            <option key={task.id} value={task.id}>
              {task.number} · {task.title}
            </option>
          ))}
        </SearchSelect>
        <IconButton
          icon="add"
          type="submit"
          label={`Assign selected task to ${person.name} for today`}
          disabled={pending || !taskId}
        />
      </form>
      {editing ? (
        <form
          key={editing.id}
          aria-label="Edit member task"
          className="space-y-2 border-b border-[var(--color-line)] pb-3"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            run(async () => {
              const result = await manageTeamTaskAction({
                taskId: editing.id,
                memberId: person.id,
                priority: String(form.get('priority')) as Task['priority'],
                endAt: String(form.get('endAt') || '') || null,
                replacementId: String(form.get('replacementId') || ''),
              });
              if (!result.error) setEditing(null);
              return result;
            });
          }}
        >
          <p className="text-sm font-medium">
            {editing.number} · {editing.title}
          </p>
          <label className="block text-xs">
            Priority
            <SearchSelect name="priority" className={field} defaultValue={editing.priority}>
              {['urgent', 'high', 'normal', 'low'].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </SearchSelect>
          </label>
          <label className="block text-xs">
            Deadline
            <CalendarInput
              type="datetime-local"
              name="endAt"
              className={field}
              defaultValue={editing.endAt ?? ''}
            />
          </label>
          <label className="block text-xs">
            Reassign
            <SearchSelect searchable name="replacementId" className={field} defaultValue="">
              <option value="">Keep current assignees</option>
              {data.people
                .filter((member) => member.id !== person.id)
                .map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
            </SearchSelect>
          </label>
          <div className="flex justify-end gap-1">
            <IconButton icon="status" type="submit" label="Save task changes" disabled={pending} />
            <IconButton
              icon="close"
              label="Cancel task changes"
              disabled={pending}
              onClick={() => setEditing(null)}
            />
          </div>
        </form>
      ) : null}
      <ul className="divide-y divide-[var(--color-line)]">
        {tasks.map((task) => (
          <li key={task.id} className="py-2">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium">
                  {task.number} · {task.title}
                </p>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  {task.project} · {task.status} · {task.priority}
                </p>
              </div>
              {data.canManage ? (
                <IconButton
                  icon="edit"
                  label={`Edit priority, deadline or assignee for ${task.number}`}
                  disabled={pending}
                  onClick={() => setEditing(task)}
                />
              ) : null}
              {task.canReview ? (
                <IconButton
                  icon="status"
                  label={`Mark ${task.number} reviewed`}
                  disabled={pending}
                  onClick={() => run(() => reviewTeamTaskAction(task.id, task.reviewId))}
                />
              ) : null}
              <IconLink
                icon="open"
                label={`Open ${task.number} details and updates`}
                href={`/tasks/${task.id}`}
              />
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 text-xs">
              <span
                className={
                  task.overdue
                    ? 'text-[var(--color-status-alert)]'
                    : 'text-[var(--color-ink-muted)]'
                }
              >
                {task.dueDate
                  ? `${task.overdue ? 'Overdue' : 'Due'} ${formatDate(task.dueDate)}`
                  : 'No deadline'}
              </span>
              {task.reviewPending ? (
                <span className="text-[var(--color-status-warn)]">Awaiting review</span>
              ) : null}
              <span className="text-[var(--color-ink-muted)]">
                Updated {formatTimestamp(task.lastUpdate)}
              </span>
            </div>
          </li>
        ))}
      </ul>
      {!tasks.length ? (
        <p className="text-sm text-[var(--color-ink-muted)]">No matching tasks.</p>
      ) : null}
    </section>
  );
}
