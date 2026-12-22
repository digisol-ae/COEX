'use client';

import { CollapsibleDetails } from '@/components/ui/collapsible-details';
import { useState } from 'react';
import { Input, Select } from '@/components/ui';
import { Icon } from '@/components/ui/icon-button';
import { FilterToggleButton, FilterToggleLink } from '@/components/ui/filter-toggle';
import { AssigneePicker } from '@/components/tasks/inline-edit';

/**
 * The Team activity filters. People are picked the way assignees are on Tasks and Spaces, and the
 * form is a plain GET, so every view is in the address and can be shared or bookmarked.
 */
export function ActivityFilters({
  from,
  to,
  todayHref,
  status,
  kinds,
  selectedPeople,
  users,
  taskStages,
  ticketStatuses,
}: {
  from: string;
  to: string;
  todayHref: string;
  status: string;
  kinds: ('task' | 'ticket')[];
  selectedPeople: string[];
  users: { id: string; name: string }[];
  taskStages: string[];
  ticketStatuses: { value: string; label: string }[];
}) {
  const [people, setPeople] = useState(selectedPeople);

  return (
    <CollapsibleDetails
      title="Activity filters"
      summary={`${from} to ${to} · ${selectedPeople.length ? `${selectedPeople.length} people` : 'All people'}${status ? ` · ${status}` : ''}`}
      className="mb-2"
    >
      <form method="get" className="coex-filters mb-3 flex flex-wrap items-end gap-1.5 text-sm">
        <input type="hidden" name="shown" value="1" />
        {people.map((id) => (
          <input key={id} type="hidden" name="person" value={id} />
        ))}

        <label className="flex flex-col gap-1">
          <span className="text-xs text-[var(--color-ink-subtle)]">From</span>
          <Input type="date" name="from" defaultValue={from} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-[var(--color-ink-subtle)]">To</span>
          <Input type="date" name="to" defaultValue={to} />
        </label>
        <FilterToggleLink
          href={todayHref}
          label="Show today's activity"
          active={false}
          icon={<Icon name="calendar" />}
        >
          Today
        </FilterToggleLink>

        <div className="flex flex-col gap-1">
          <span className="text-xs text-[var(--color-ink-subtle)]">People</span>
          <span className="flex h-9 items-center">
            <AssigneePicker users={users} selectedIds={people} onChange={setPeople} />
            {people.length === 0 ? (
              <span className="ml-2 text-xs text-[var(--color-ink-subtle)]">Everyone</span>
            ) : null}
          </span>
        </div>

        <fieldset className="flex flex-col gap-1">
          <legend className="text-xs text-[var(--color-ink-subtle)]">Show</legend>
          <span className="flex h-9 items-center gap-4">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                name="kind"
                value="task"
                defaultChecked={kinds.includes('task')}
              />
              Tasks
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                name="kind"
                value="ticket"
                defaultChecked={kinds.includes('ticket')}
              />
              Support Requests
            </label>
          </span>
        </fieldset>

        <label className="flex flex-col gap-1">
          <span className="text-xs text-[var(--color-ink-subtle)]">Stage or status</span>
          <Select name="status" defaultValue={status}>
            <option value="">Any</option>
            <optgroup label="Task stages">
              {taskStages.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </optgroup>
            <optgroup label="Support Request statuses">
              {ticketStatuses.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </optgroup>
          </Select>
        </label>

        <FilterToggleButton
          type="submit"
          label="Apply activity filters"
          active={false}
          icon={<Icon name="filter" />}
        >
          Apply
        </FilterToggleButton>
      </form>
    </CollapsibleDetails>
  );
}
