'use client';
import { SearchSelect } from '@/components/ui/search-select';

type Task = { id: string; number: string; title: string; assigned?: boolean };
export function TaskPicker({
  tasks,
  value,
  onChange,
  showAssignment = false,
  disabled = false,
  className,
}: {
  tasks: Task[];
  value: string;
  onChange: (id: string) => void;
  showAssignment?: boolean;
  disabled?: boolean;
  /** Replaces the default control styling, for screens with their own compact controls. */
  className?: string;
}) {
  return (
    <div className="w-full min-w-0 flex-1 sm:max-w-lg">
      <SearchSelect
        searchable
        aria-label="Task to commit today"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className={
          className ??
          'min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-2.5 text-sm'
        }
      >
        <option value="">Search tasks…</option>
        {tasks.map((task) => (
          <option key={task.id} value={task.id}>
            {task.number} · {task.title}
            {showAssignment && !task.assigned ? ' · assign to me' : ''}
          </option>
        ))}
      </SearchSelect>
    </div>
  );
}
