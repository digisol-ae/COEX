import { formatDate as appDate } from '@coex/shared/core/date-format';
import Link from 'next/link';
import styles from './focused-work.module.css';
import { DeskFocusButton } from '@/components/tasks/desk-focus-button';
import { AddToToday } from './add-to-today';
import { EmptyState } from '@/components/ui';
import { Progress } from '@/components/ui/progress';
import type { TaskSummary } from '@/modules/tasks/services/task.service';

export function DeskTaskRows({
  tasks,
  showAssignee = false,
}: {
  tasks: TaskSummary[];
  showAssignee?: boolean;
}) {
  if (!tasks.length) return <EmptyState message="No tasks here right now." />;
  return (
    <ul className="divide-y divide-[var(--color-line)]">
      {tasks.map((task) => (
        <li key={task.id} className="flex min-w-0 items-center gap-2 py-2">
          <div className="min-w-0 flex-1">
            <Link
              href={`/tasks/${task.id}`}
              className="block break-words text-sm font-medium hover:underline"
            >
              {task.title}
            </Link>
            <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-[var(--color-ink-muted)]">
              <span>{task.spaceName}</span>
              {showAssignee ? <span>{task.assigneeNames.join(', ') || 'Unassigned'}</span> : null}
              <span>{task.status}</span>
              {task.endAt ? (
                <time
                  className={
                    task.isOverdue && !task.isClosed ? 'text-[var(--color-status-alert)]' : ''
                  }
                  dateTime={new Date(task.endAt).toISOString()}
                >
                  {task.isOverdue && !task.isClosed ? 'Overdue · ' : ''}
                  {appDate(new Date(task.endAt))}
                </time>
              ) : null}
            </div>
          </div>
          {!task.isClosed ? <AddToToday taskId={task.id} /> : null}
        </li>
      ))}
    </ul>
  );
}

export function MyFocus({
  tasks,
  projects,
}: {
  tasks: TaskSummary[];
  projects: {
    id: string;
    name: string;
    progress: number;
    openCount: number;
    overdueCount: number;
  }[];
}) {
  const count = tasks.length + projects.length;
  return (
    <section className={styles.panel} aria-labelledby="my-focus-title">
      <header className={styles.header}>
        <span className={styles.symbol} aria-hidden="true">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          >
            <path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="my-focus-title" className="text-xl font-semibold tracking-tight">
              My Focus
            </h2>
            {count ? <span className={styles.count}>{count} in focus</span> : null}
          </div>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            Chosen by you. Kept within reach.
          </p>
        </div>
        {count ? (
          <Link href="/tasks" className={styles.add}>
            <span aria-hidden="true">＋</span> Add focus
          </Link>
        ) : null}
      </header>
      {!count ? (
        <div className={styles.empty}>
          <div>
            <h3 className="text-sm font-semibold">Choose your focus</h3>
            <p className="mt-1 max-w-sm text-sm text-[var(--color-ink-muted)]">
              Use “Add to my focus” on a task or project to keep it here.
            </p>
          </div>
          <Link
            href="/tasks"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium hover:bg-[var(--color-surface-muted)]"
          >
            Choose a task <span aria-hidden="true">↗</span>
          </Link>
        </div>
      ) : null}
      <div className="space-y-5">
        {projects.length ? (
          <div>
            <h3 className={styles.label}>Projects</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {projects.map((project) => (
                <article key={project.id} className={`${styles.card} card-tint`}>
                  <div className="mb-4 flex items-start gap-3">
                    <Link
                      href={`/spaces/${project.id}`}
                      className={`${styles.title} min-w-0 flex-1`}
                    >
                      {project.name}
                      <span className={styles.arrow} aria-hidden="true">
                        ↗
                      </span>
                    </Link>
                    <DeskFocusButton kind="project" itemId={project.id} compact />
                  </div>
                  <Progress percent={project.progress} label={`${project.name} progress`} />
                  <div className={styles.meta}>
                    <span>
                      {project.openCount} open {project.openCount === 1 ? 'task' : 'tasks'}
                    </span>
                    {project.overdueCount ? (
                      <span className={styles.overdue}>{project.overdueCount} overdue</span>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : null}
        {tasks.length ? (
          <div>
            <h3 className={styles.label}>Tasks</h3>
            <ul className="space-y-2">
              {tasks.map((task) => (
                <li key={task.id} className={`${styles.card} card-tint`}>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="mb-1 text-[11px] text-[var(--color-ink-muted)]">
                        {task.spaceName}
                      </p>
                      <Link href={`/tasks/${task.id}`} className={styles.title}>
                        {task.title}
                        <span className={styles.arrow} aria-hidden="true">
                          ↗
                        </span>
                      </Link>
                      <div className={styles.meta}>
                        <span>{task.assigneeNames.join(', ') || 'Unassigned'}</span>
                        <span className={styles.status}>{task.status}</span>
                        {task.endAt ? (
                          <time
                            className={task.isOverdue ? styles.overdue : undefined}
                            dateTime={new Date(task.endAt).toISOString()}
                          >
                            {task.isOverdue ? 'Overdue · ' : 'Due '}
                            {appDate(new Date(task.endAt))}
                          </time>
                        ) : null}
                      </div>
                    </div>
                    <DeskFocusButton kind="task" itemId={task.id} compact />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
