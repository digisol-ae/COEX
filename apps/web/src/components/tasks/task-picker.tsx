'use client';
import { SearchSelect } from '@/components/ui/search-select';

type Task = { id: string; number: string; title: string; assigned?: boolean };
export function TaskPicker({
  tasks,
  value,
  onChange,
  showAssignment = false,
  disabled = false,
}: {
  tasks: Task[];
  value: string;
  onChange: (id: string) => void;
  showAssignment?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="w-full min-w-0 sm:max-w-lg">
      <SearchSelect
        searchable
        aria-label="Task to commit today"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="min-h-11 w-full rounded border border-[var(--color-line)] bg-transparent px-2 text-sm"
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
