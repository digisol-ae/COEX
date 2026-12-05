import { TodayCommitments } from './today';
import { loadDailyCommitments } from '@/modules/tasks/services/daily-commitment.service';
import { MemberList } from '../member-list';
import { officeDate } from '@coex/shared/tasks/office-day';
import { TeamOverviewTabs } from '@/components/navigation/team-overview-tabs';
import { hasTeamLeadership } from '@/modules/tasks/services/team-scope.service';
import Link from 'next/link';
import { asUser, requireStaffUser as requireUser } from '@/lib/session';
import { loadDashboard } from '@/modules/tasks/services/dashboard.service';
import { loadTeamDeskSnapshot } from '@/modules/tickets/services/metrics.service';
import { Card, CardSection, EmptyState, PageHeader } from '@/components/ui';

export const metadata = { title: 'Team Overview · Worktello' };

/** Team summaries are separate from the employee's personal My Work context. */
export default async function TeamOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const user = await requireUser();
  const seesTasks =
    user.permissions.includes('task.read.all') || (await asUser(user, hasTeamLeadership));
  const seesTickets = user.permissions.includes('ticket.read.all');
  if ((await searchParams).view !== 'overview') {
    const today = seesTasks ? await asUser(user, () => loadDailyCommitments()) : null;
    return (
      <div className="mx-auto max-w-5xl">
        <PageHeader
          title="Team Overview"
          description="Daily commitments, progress and recorded work across your reporting scope."
          action={
            user.permissions.includes('timesheet.read.all') ? (
              <Link href="/time/activity" className="text-sm underline underline-offset-4">
                Activity report
              </Link>
            ) : undefined
          }
        />
        <TeamOverviewTabs
          active="today"
          showActivity={user.permissions.includes('timesheet.read.all')}
        />
        {today ? (
          <TodayCommitments data={today} />
        ) : (
          <EmptyState message="Team summaries are available to people with team reporting access." />
        )}
      </div>
    );
  }

  const { data, desk } = await asUser(user, async () => ({
    data: seesTasks ? await loadDashboard({}) : null,
    desk: seesTickets ? await loadTeamDeskSnapshot() : null,
  }));

  const tiles = data
    ? ([
        { label: 'Open', value: data.tiles.open, href: '/tasks', tone: 'ink' },
        { label: 'Overdue', value: data.tiles.overdue, href: '/tasks?overdue=1', tone: 'alert' },
        { label: 'Due today', value: data.tiles.dueToday, href: '/tasks', tone: 'warn' },
        {
          label: 'Unassigned',
          value: data.tiles.unassigned,
          href: '/tasks?unassigned=1',
          tone: 'ink',
        },
        { label: 'Blocked', value: data.tiles.blocked, href: '/tasks', tone: 'ink' },
      ] as const)
    : [];

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Team Overview"
        description="Workload, project progress and support priorities within your reporting access."
        action={
          user.permissions.includes('timesheet.read.all') ? (
            <Link href="/time/activity" className="text-sm underline underline-offset-4">
              Activity report
            </Link>
          ) : undefined
        }
      />
      <TeamOverviewTabs
        active="overview"
        showActivity={user.permissions.includes('timesheet.read.all')}
      />
      {!seesTasks && !seesTickets && (
        <EmptyState message="Team summaries are available to people with team reporting access." />
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(seesTasks ? tiles : []).map((tile) => (
          <Link key={tile.label} href={tile.href}>
            <Card className="h-full px-4 py-4 transition-colors hover:bg-[var(--color-surface-muted)]">
              <p className="text-xs font-medium tracking-wide text-[var(--color-ink-subtle)] uppercase">
                {tile.label}
              </p>
              <p
                className={
                  tile.value === 0
                    ? 'mt-1 text-2xl font-bold text-[var(--color-ink-subtle)]'
                    : tile.tone === 'alert'
                      ? 'mt-1 text-2xl font-bold text-[var(--color-status-alert)]'
                      : tile.tone === 'warn'
                        ? 'mt-1 text-2xl font-bold text-[var(--color-status-warn)]'
                        : 'mt-1 text-2xl font-bold text-[var(--color-ink)]'
                }
              >
                {tile.value}
              </p>
            </Card>
          </Link>
        ))}
      </div>

      {desk ? (
        <Card className="mt-4">
          <CardSection title="Team Support">
            <div className="flex flex-wrap gap-4 text-sm">
              <DeskCount
                label="Open Requests"
                value={desk.open}
                href="/support/tickets?scope=open"
              />
              <DeskCount
                label="Unassigned"
                value={desk.unassigned}
                href="/support/tickets?scope=unassigned"
                tone={desk.unassigned > 0 ? 'warn' : undefined}
              />
              <DeskCount
                label="Past target"
                value={desk.breached}
                href="/support/tickets?scope=breached"
                tone={desk.breached > 0 ? 'alert' : undefined}
              />
              <DeskCount
                label="Reply due within four hours"
                value={desk.dueSoon}
                href="/support/tickets?scope=open"
              />
            </div>
          </CardSection>
        </Card>
      ) : null}

      {data && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card>
            <CardSection title="Open work by project">
              {data.bySpace.length === 0 ? (
                <EmptyState message="Nothing open." />
              ) : (
                <ul className="space-y-2">
                  {data.bySpace.map((row) => (
                    <li key={row.id}>
                      <Link
                        href={`/tasks?space=${encodeURIComponent(row.id)}`}
                        aria-label={`View ${row.count} open task${row.count === 1 ? '' : 's'} in ${row.label}`}
                        className="group flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-[var(--color-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-red)]"
                      >
                        <span className="min-w-0 break-words text-[var(--color-ink)] group-hover:underline">
                          {row.label}
                        </span>
                        <span className="flex shrink-0 items-center gap-3 text-[var(--color-ink-muted)]">
                          <span>{row.count}</span>
                          <span aria-hidden="true">→</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardSection>
          </Card>

          <Card>
            <CardSection title="Open work by person">
              {data.byAssignee.length === 0 ? (
                <EmptyState message="Nothing assigned." />
              ) : (
                <MemberList
                  variant="overview"
                  members={data.byAssignee.map((row) => ({
                    id: row.id,
                    name: row.label,
                    title: null,
                    email: '',
                  }))}
                  overviewRows={data.byAssignee}
                  currentMonth={officeDate().slice(0, 7)}
                  scope={{ source: 'overview' }}
                />
              )}
            </CardSection>
          </Card>
        </div>
      )}

      {data && (
        <Card className="mt-6">
          <CardSection title="Untouched for more than seven days">
            {data.ageing.length === 0 ? (
              <EmptyState message="Nothing is going stale. Everything open has been touched this week." />
            ) : (
              <ul className="space-y-2">
                {data.ageing.map((task) => (
                  <li key={task.id} className="flex items-center justify-between gap-3 text-sm">
                    <Link
                      href={`/tasks/${task.id}`}
                      className="truncate text-[var(--color-ink)] underline-offset-4 hover:underline"
                    >
                      <span className="font-mono text-xs text-[var(--color-ink-subtle)]">
                        {task.number}
                      </span>{' '}
                      {task.title}
                    </Link>
                    <span className="shrink-0 text-xs text-[var(--color-ink-muted)]">
                      {task.days} days
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardSection>
        </Card>
      )}
    </div>
  );
}

function DeskCount({
  label,
  value,
  href,
  tone,
}: {
  label: string;
  value: number;
  href: string;
  tone?: 'warn' | 'alert';
}) {
  return (
    <Link href={href} className="group">
      <p className="text-xs tracking-wide text-[var(--color-ink-subtle)] uppercase">{label}</p>
      <p
        className={
          value === 0
            ? 'text-xl font-bold text-[var(--color-ink-subtle)] tabular-nums'
            : tone === 'alert'
              ? 'text-xl font-bold text-[var(--color-status-alert)] tabular-nums'
              : tone === 'warn'
                ? 'text-xl font-bold text-[var(--color-status-warn)] tabular-nums'
                : 'text-xl font-bold text-[var(--color-ink)] tabular-nums'
        }
      >
        {value}
      </p>
    </Link>
  );
}
