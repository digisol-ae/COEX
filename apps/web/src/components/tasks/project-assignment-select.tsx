'use client';
import { useState } from 'react';
export type ProjectTeamChoice = { id: string; name: string; status: string; expired: boolean };
export function ProjectAssignmentSelect({
  label,
  name,
  options,
  initial = [],
  help,
}: {
  label: string;
  name: string;
  options: { id: string; name: string; unavailable?: boolean }[];
  initial?: string[];
  help: string;
}) {
  const [selected, setSelected] = useState(initial);
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold">{label}</span>
        <button
          type="button"
          aria-label={`About ${label.toLowerCase()}`}
          data-tooltip={help}
          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--color-ink-muted)] focus-visible:outline-2"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v6M12 7v1" />
          </svg>
          <span className="sr-only">{help}</span>
        </button>
      </div>
      <details
        className="relative"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary')?.focus();
          }
        }}
      >
        <summary
          aria-label={`Select ${label.toLowerCase()}`}
          className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 py-2 text-sm [&::-webkit-details-marker]:hidden"
        >
          <span className="truncate">
            {selected.length
              ? options
                  .filter((option) => selected.includes(option.id))
                  .map((option) => option.name)
                  .join(', ')
              : `Select ${label.toLowerCase().replace('assigned ', '')}`}
          </span>
          <span aria-hidden="true">⌄</span>
        </summary>
        <div className="absolute right-0 left-0 z-10 mt-1 max-h-60 overflow-y-auto rounded border border-[var(--color-line)] bg-[var(--color-surface)] p-1 shadow-[var(--shadow-pop)]">
          {options
            .filter((option) => !option.unavailable || selected.includes(option.id))
            .map((option) => (
              <label
                key={option.id}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-2 text-sm hover:bg-[var(--color-surface-muted)]"
              >
                <input
                  type="checkbox"
                  name={name}
                  value={option.id}
                  checked={selected.includes(option.id)}
                  onChange={(event) =>
                    setSelected(
                      event.target.checked
                        ? [...selected, option.id]
                        : selected.filter((id) => id !== option.id),
                    )
                  }
                />
                {option.name}
                {option.unavailable ? ' (unavailable)' : ''}
              </label>
            ))}
          {!options.some((option) => !option.unavailable) && (
            <p className="p-2 text-sm text-[var(--color-ink-muted)]">No available options.</p>
          )}
        </div>
      </details>
    </div>
  );
}
export function ProjectTeamSelect({
  teams,
  initial = [],
}: {
  teams: ProjectTeamChoice[];
  initial?: string[];
}) {
  return (
    <ProjectAssignmentSelect
      label="Assigned teams"
      name="teamIds"
      initial={initial}
      options={teams.map((team) => ({
        ...team,
        unavailable: team.status !== 'active' || team.expired,
      }))}
      help="Selected teams can open this project subject to private member and folder rules. Leave Assigned members empty to include the full teams. Empty team selection keeps existing workspace or member access. Workspace administrators retain administration access."
    />
  );
}
