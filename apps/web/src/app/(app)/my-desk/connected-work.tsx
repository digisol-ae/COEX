'use client';
import { formatDate as appDate } from '@coex/shared/core/date-format';
import Link from 'next/link';
import { useState } from 'react';
import { Badge, EmptyState, Table, Td, Th } from '@/components/ui';
import type { TaskSummary } from '@/modules/tasks/services/task.service';
export function ConnectedWork({ tasks }: { tasks: (TaskSummary & { connections: string[] })[] }) {
  const [filter, setFilter] = useState('all');
  const visible = tasks.filter(
    (task) =>
      filter === 'all' ||
      (filter === 'assigned'
        ? task.connections.includes('Assignee')
        : filter === 'supervision'
          ? task.connections.some((role) => ['Manager', 'Team Leader'].includes(role))
          : task.connections.some((role) => ['Following', 'Reviewer', 'Creator'].includes(role))),
  );
  return (
    <section className="mb-5 space-y-3">
      <div className="flex flex-wrap gap-2" aria-label="My connection filters">
        {[
          ['all', 'All connected work'],
          ['assigned', 'Assigned to me'],
          ['supervision', 'Under my supervision'],
          ['involved', 'Following / involved'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={`rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm ${filter === value ? 'bg-[var(--color-surface-muted)] font-semibold' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>
      {!visible.length ? (
        <EmptyState message="No tasks match this view." />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Task</Th>
              <Th>Project</Th>
              <Th>My connection</Th>
              <Th>Status</Th>
              <Th>Due</Th>
            </tr>
          </thead>
          <tbody>
            {visible.map((task) => (
              <tr key={task.id}>
                <Td>
                  <Link href={`/tasks/${task.id}`} className="font-medium underline">
                    {task.number} · {task.title}
                  </Link>
                </Td>
                <Td>{task.spaceName}</Td>
                <Td>
                  <span className="flex flex-wrap gap-1">
                    {task.connections.map((role) => (
                      <Badge key={role}>{role}</Badge>
                    ))}
                  </span>
                </Td>
                <Td>{task.status}</Td>
                <Td>{task.endAt ? appDate(new Date(task.endAt)) : '—'}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </section>
  );
}
