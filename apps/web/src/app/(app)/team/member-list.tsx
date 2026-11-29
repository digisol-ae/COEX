'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { SettingsDrawer } from '@/components/ui/settings-drawer';
import { Progress } from '@/components/ui/progress';
import { MonthlyTaskCompletion } from '@/components/ui/monthly-task-completion';
import type {
  MemberOverview,
  MemberOverviewScope,
} from '@/modules/core/services/member-overview.service';
import { memberOverviewAction } from './actions';

export type TaskView = 'all' | 'open' | 'progress' | 'overdue' | 'completed' | 'due';
export function MemberList({
  members,
  currentMonth,
  variant = 'directory',
  overviewRows = [],
  scope,
}: {
  members: { id: string; name: string; title: string | null; email: string }[];
  currentMonth: string;
  variant?: 'directory' | 'overview';
  overviewRows?: { id: string; count: number }[];
  scope?: MemberOverviewScope;
}) {
  const [selected, setSelected] = useState<(typeof members)[number] | null>(null);
  const [data, setData] = useState<MemberOverview | null>(null);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const request = useRef(0);
  const [month, setMonth] = useState(currentMonth);
  const [taskView, setTaskView] = useState<TaskView | null>(null);
  const [projectId, setProjectId] = useState('');
  const resultsRef = useRef<HTMLElement>(null);
  const [resultNavigation, setResultNavigation] = useState(0);
  useEffect(() => {
    if (resultNavigation)
      resultsRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [resultNavigation]);
  function open(member: (typeof members)[number], initialView: TaskView | null = null) {
    const token = ++request.current;
    setSelected(member);
    setData(null);
    setError('');
    setMonth(currentMonth);
    setTaskView(initialView);
    setProjectId('');
    start(async () => {
      try {
        const result = await memberOverviewAction(member.id, scope);
        if (request.current !== token) return;
        setData(result.data ?? null);
        setError(result.error ?? '');
        if (initialView) setResultNavigation((value) => value + 1);
      } catch {
        if (request.current === token) setError('Could not load this member. Close and try again.');
      }
    });
  }
  const tasks = data?.tasks ?? [];
  const due = tasks.filter((task) => task.dueMonth === month);
  const completedDue = due.filter((task) => task.closed).length;
  function showTasks(view: TaskView, project = '') {
    setTaskView(view);
    setProjectId(project);
    setResultNavigation((value) => value + 1);
  }
  const visible = tasks.filter(
    (task) =>
      (!projectId || task.projectId === projectId) &&
      (taskView === 'open'
        ? !task.closed
        : taskView === 'progress'
          ? task.inProgress
          : taskView === 'overdue'
            ? task.overdue
            : taskView === 'completed'
              ? task.closed
              : taskView === 'due'
                ? task.dueMonth === month
                : true),
  );
  return (
    <>
      {variant === 'overview' ? (
        <ul className="space-y-2">
          {members.map((member) => (
            <li
              key={member.id}
              className="relative flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 hover:bg-[var(--color-surface-muted)]"
            >
              <Avatar name={member.name} size="small" />
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => open(member)}
                className="min-w-0 flex-1 break-words text-left text-sm hover:underline after:absolute after:inset-0 after:rounded-lg"
                aria-label={`View ${member.name}'s work and progress`}
              >
                {member.name}
              </button>
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => open(member, 'open')}
                className="relative z-10 flex min-h-9 min-w-12 items-center justify-center gap-3 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-2 text-sm tabular-nums hover:bg-[var(--color-surface-muted)]"
                aria-label={`View open tasks assigned to ${member.name}`}
              >
                <span>{overviewRows.find((row) => row.id === member.id)?.count ?? 0}</span>
                <span aria-hidden="true">→</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)]">
          <div
            aria-hidden="true"
            className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.4fr)_20px] gap-4 border-b border-[var(--color-line)] bg-[var(--color-surface-muted)] px-5 py-3 text-xs font-medium text-[var(--color-ink-muted)] md:grid"
          >
            <span>Team member</span>
            <span>Job title</span>
            <span>Email</span>
            <span />
          </div>
          <ul className="divide-y divide-[var(--color-line)]">
            {members.map((member) => (
              <li
                key={member.id}
                className="relative grid gap-2 px-5 py-4 hover:bg-[var(--color-surface-muted)] md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.4fr)_20px] md:items-center md:gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={member.name} />
                  <h2 className="min-w-0 font-semibold">
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      aria-label={`View ${member.name}`}
                      className="text-left after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-person-1)]"
                      onClick={() => open(member)}
                    >
                      {member.name}
                    </button>
                  </h2>
                </div>
                <p className="text-sm text-[var(--color-ink-muted)]">{member.title || '—'}</p>
                <a
                  className="relative z-10 w-fit break-all text-sm text-[var(--color-brand-red)] underline underline-offset-4"
                  href={`mailto:${member.email}`}
                >
                  {member.email}
                </a>
                <span aria-hidden="true" className="hidden text-[var(--color-ink-muted)] md:block">
                  ›
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {selected ? (
        <SettingsDrawer
          title={selected.name}
          open
          onClose={() => {
            ++request.current;
            setSelected(null);
          }}
        >
          <div className="space-y-6" aria-busy={pending}>
            <div className="flex items-center gap-3">
              <Avatar name={selected.name} />
              <div>
                <p className="font-semibold">
                  {data?.member.title || selected.title || 'Team member'}
                </p>
                <a
                  className="break-all text-sm underline"
                  href={`mailto:${data?.member.email || selected.email}`}
                >
                  {data?.member.email || selected.email}
                </a>
                {data ? (
                  <p className="mt-1 text-xs text-[var(--color-ink-muted)]">{data.member.level}</p>
                ) : null}
              </div>
            </div>
            {data ? (
              <p className="text-xs text-[var(--color-ink-muted)]">{data.scopeLabel}</p>
            ) : null}
            {error ? (
              <p role="alert" className="text-sm text-[var(--color-status-alert)]">
                {error}
              </p>
            ) : null}
            {!data && pending ? (
              <p role="status" className="py-3 text-sm text-[var(--color-ink-muted)]">
                Loading member overview…
              </p>
            ) : null}
            {data ? (
              <>
                <section className="space-y-2">
                  <h3 className="font-semibold">Teams & responsibilities</h3>
                  {data.teams.length ? (
                    <ul className="space-y-1">
                      {data.teams.map((team) => (
                        <li
                          key={team.id}
                          className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-1 text-sm"
                        >
                          <span className="font-medium">{team.name}</span>
                          <span className="text-xs text-[var(--color-ink-muted)]">
                            {team.roles.join(' · ')}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-[var(--color-ink-muted)]">
                      No active team assignments.
                    </p>
                  )}
                </section>
                {!data.canViewWork ? (
                  <p className="text-sm text-[var(--color-ink-muted)]">
                    Workload details are available for your own work or members within your
                    permitted management scope.
                  </p>
                ) : (
                  <>
                    <section className="space-y-3">
                      <h3 className="font-semibold">Assigned tasks</h3>
                      <p className="text-xs text-[var(--color-ink-muted)]">
                        Current assignments visible to you. Open includes in-progress and overdue
                        tasks.
                      </p>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                        {(
                          [
                            ['all', 'Total', tasks.length],
                            ['open', 'Open', tasks.filter((t) => !t.closed).length],
                            ['progress', 'In progress', tasks.filter((t) => t.inProgress).length],
                            ['overdue', 'Overdue', tasks.filter((t) => t.overdue).length],
                            ['completed', 'Completed', tasks.filter((t) => t.closed).length],
                          ] as const
                        ).map(([view, label, count]) => (
                          <button
                            key={view}
                            type="button"
                            onClick={() => showTasks(view)}
                            aria-pressed={taskView === view && !projectId}
                            className="card-tint rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-3 text-left hover:bg-[var(--color-surface-muted)]"
                          >
                            <span className="block text-xl font-semibold tabular-nums">
                              {count}
                            </span>
                            <span className="text-xs text-[var(--color-ink-muted)]">{label}</span>
                          </button>
                        ))}
                      </div>
                    </section>
                    <MonthlyTaskCompletion
                      month={month}
                      completed={completedDue}
                      total={due.length}
                      onMonthChange={setMonth}
                      onOpenTasks={() => showTasks('due')}
                    />
                    <section className="space-y-3">
                      <h3 className="font-semibold">Projects ({data.projects.length})</h3>
                      {data.projects.length ? (
                        <ul className="divide-y divide-[var(--color-line)]">
                          {data.projects.map((project) => {
                            const assigned = tasks.filter((task) => task.projectId === project.id);
                            const periodTasks = assigned.filter((task) => task.dueMonth === month);
                            const closed = periodTasks.filter((task) => task.closed).length;
                            return (
                              <li key={project.id} className="space-y-2 py-4">
                                <p className="font-medium">{project.name}</p>
                                <p className="text-xs text-[var(--color-ink-muted)]">
                                  {project.connections.join(' · ')}
                                </p>
                                <div className="flex flex-wrap items-center gap-3">
                                  <button
                                    type="button"
                                    className="text-sm underline underline-offset-4"
                                    onClick={() => showTasks('all', project.id)}
                                  >
                                    {assigned.length} assigned tasks
                                  </button>
                                  <button
                                    type="button"
                                    className="text-sm underline underline-offset-4"
                                    onClick={() => showTasks('open', project.id)}
                                  >
                                    {assigned.filter((t) => !t.closed).length} open
                                  </button>
                                </div>
                                {periodTasks.length ? (
                                  <>
                                    <Progress
                                      percent={(closed / periodTasks.length) * 100}
                                      label={`${project.name}: completion of tasks due in selected month`}
                                    />
                                    <button
                                      type="button"
                                      className="text-xs underline underline-offset-4"
                                      onClick={() => showTasks('due', project.id)}
                                    >
                                      {closed} of {periodTasks.length} due tasks completed
                                    </button>
                                  </>
                                ) : (
                                  <p className="text-xs text-[var(--color-ink-muted)]">
                                    No assigned tasks due in the selected month.
                                  </p>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="text-sm text-[var(--color-ink-muted)]">
                          No assigned projects visible in your scope.
                        </p>
                      )}
                    </section>
                    {taskView ? (
                      <section
                        className="space-y-3"
                        aria-labelledby="member-task-results"
                        ref={resultsRef}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 id="member-task-results" className="font-semibold">
                            {projectId
                              ? data.projects.find((p) => p.id === projectId)?.name
                              : 'Assigned tasks'}{' '}
                            ·{' '}
                            {taskView === 'due'
                              ? month
                              : taskView === 'progress'
                                ? 'In progress'
                                : taskView === 'all'
                                  ? 'All'
                                  : taskView}{' '}
                            ({visible.length})
                          </h3>
                          <button
                            type="button"
                            className="text-xs underline"
                            onClick={() => setTaskView(null)}
                          >
                            Hide list
                          </button>
                        </div>
                        {visible.length ? (
                          <ul className="divide-y divide-[var(--color-line)]">
                            {visible.map((task) => (
                              <li key={task.id} className="space-y-1 py-3">
                                <Link
                                  href={`/tasks/${task.id}`}
                                  className="text-sm font-medium underline underline-offset-4"
                                >
                                  {task.number} · {task.title}
                                </Link>
                                <p className="text-xs text-[var(--color-ink-muted)]">
                                  {task.projectName} · {task.status}
                                  {task.dueDate ? ` · Due ${task.dueDate}` : ''}
                                </p>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-[var(--color-ink-muted)]">
                            No tasks match this selection.
                          </p>
                        )}
                      </section>
                    ) : null}
                  </>
                )}
              </>
            ) : null}
          </div>
        </SettingsDrawer>
      ) : null}
    </>
  );
}
