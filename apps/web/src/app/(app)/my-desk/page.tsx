import { TodayCommitments } from '../team/overview/today';
import { loadDailyCommitments } from '@/modules/tasks/services/daily-commitment.service';
import { DeskTaskRows } from './focused-work';
import { deskStyles, glassPanel } from './desk-styles';
import { formatDate } from '@coex/shared/core/date-format';
import { formatMinutes } from '@coex/shared/time/week';
import { DeskIcon } from '@/components/ui/desk-icon';
import { officeDate } from '@coex/shared/tasks/office-day';
import { asUser, requirePermission } from '@/lib/session';
import { listTasks } from '@/modules/tasks/services/task.service';
import { listMyDeskHistory } from '@/modules/tasks/services/desk.service';
import { MyDeskTabs } from './my-desk-tabs';
import { Icon, type IconName } from '@/components/ui/icon-button';

export const metadata = { title: 'My Desk · Worktello' };
export default async function MyDeskPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; person?: string; from?: string; to?: string }>;
}) {
  const user = await requirePermission('task.read.own');
  const params = await searchParams;

  const view = params.view === 'history' ? 'history' : 'today';
  const data = await asUser(user, async () => ({
    daily: await loadDailyCommitments(true),
    history: await listMyDeskHistory(),
    assignedTasks: await listTasks({
      assigneeId: user.id,
      includeClosed: true,
      personalWork: 'all',
    }),
  }));
  const committedIds = new Set(
    data.daily.people.flatMap((person) => person.commitments.map((row) => row.taskId)),
  );
  const openAssigned = data.assignedTasks.filter(
    (task) => !task.isClosed && !committedIds.has(task.id),
  );
  const today = officeDate();
  const upcoming = openAssigned.filter(
    (task) => task.endAt && officeDate(new Date(task.endAt)) > today,
  );
  const upcomingIds = new Set(upcoming.map((task) => task.id));
  const todayTasks = openAssigned
    .filter((task) => !upcomingIds.has(task.id))
    .sort(
      (a, b) =>
        Number(b.isOverdue) - Number(a.isOverdue) ||
        (a.endAt ? new Date(a.endAt).getTime() : Infinity) -
          (b.endAt ? new Date(b.endAt).getTime() : Infinity),
    );
  const completed = data.assignedTasks.filter((task) => task.isClosed);
  const overdueCount = todayTasks.filter((task) => task.isOverdue).length;
  // Overdue and due-today work stays in view; work without a date folds away until wanted.
  const focusTasks = todayTasks.filter((task) => task.endAt);
  const undatedTasks = todayTasks.filter((task) => !task.endAt);
  const commitmentTotal = data.daily.people.reduce((sum, person) => sum + person.total, 0);
  const commitmentDone = data.daily.people.reduce((sum, person) => sum + person.completed, 0);
  const recordedMinutes = data.daily.people.reduce(
    (sum, person) =>
      sum + (person.recordedWork ?? []).reduce((total, item) => total + item.minutes, 0),
    0,
  );
  const percent = commitmentTotal ? Math.round((commitmentDone / commitmentTotal) * 100) : 0;
  const officeZone = process.env.OFFICE_TZ ?? 'Asia/Dubai';
  const now = new Date();
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone: officeZone,
    }).format(now),
  );
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const weekday = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    timeZone: officeZone,
  }).format(now);
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;
  const summary = summarizeDay({
    committed: commitmentTotal,
    done: commitmentDone,
    open: todayTasks.length,
    overdue: overdueCount,
  });

  return (
    <div className={`${deskStyles.desk} mx-auto max-w-6xl`}>
      <MyDeskTabs
        initialTab={view}
        history={data.history}
        heading={
          <div className="flex min-w-0 items-center gap-3">
            <span className={`${deskStyles.appIcon} ${glassPanel}`}>
              <span className="inline-flex -scale-x-100">
                <DeskIcon size={20} />
              </span>
            </span>
            <div className="min-w-0">
              <h1 className="text-xl leading-tight font-semibold tracking-tight text-[var(--color-ink)]">
                My Desk
              </h1>
              <p className="text-xs text-[var(--color-ink-muted)]">
                Your commitments, tasks and finished days
              </p>
            </div>
          </div>
        }
        historyContent={
          <section className={`${glassPanel} mb-4`} aria-labelledby="completed-work-title">
            <header className={deskStyles.panelHeader}>
              <span className={deskStyles.panelIcon} aria-hidden="true">
                <Icon name="archive" />
              </span>
              <h2 id="completed-work-title" className={`${deskStyles.panelTitle} flex-1`}>
                Completed work
              </h2>
              {completed.length ? (
                <span className={deskStyles.chip}>{completed.length}</span>
              ) : null}
            </header>
            <div className={deskStyles.panelBody}>
              <DeskTaskRows tasks={completed} showAssignee />
            </div>
          </section>
        }
        today={
          <>
            <section className={`${glassPanel} ${deskStyles.hero}`} aria-label="Today at a glance">
              <div className={deskStyles.heroMain}>
                <div className="min-w-0 flex-1">
                  <p className={deskStyles.eyebrow}>
                    {weekday} · {formatDate(data.daily.workDate)}
                  </p>
                  <h2 className={deskStyles.greeting}>
                    {greeting}, {firstName}
                  </h2>
                  <p className={deskStyles.summary}>{summary}</p>
                </div>
                <ProgressRing done={commitmentDone} total={commitmentTotal} percent={percent} />
              </div>
              <dl className={deskStyles.metrics}>
                <Metric icon="inbox" label="Open tasks" value={String(todayTasks.length)} />
                <Metric
                  icon="alert"
                  label="Overdue"
                  value={String(overdueCount)}
                  tone={overdueCount ? 'alert' : undefined}
                />
                <Metric icon="calendar" label="Upcoming" value={String(upcoming.length)} />
                {data.daily.activityAvailable ? (
                  <Metric
                    icon="clock"
                    label="Time recorded"
                    value={formatMinutes(recordedMinutes)}
                  />
                ) : null}
              </dl>
            </section>
            <div className={deskStyles.todayGrid}>
              <TodayCommitments data={data.daily} personal />
              <section className={glassPanel} aria-labelledby="my-tasks-title">
                <header className={deskStyles.panelHeader}>
                  <span className={deskStyles.panelIcon} aria-hidden="true">
                    <Icon name="queue" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 id="my-tasks-title" className={deskStyles.panelTitle}>
                      My tasks
                    </h2>
                    <p className={deskStyles.panelSubtitle}>Not committed today · overdue first</p>
                  </div>
                  {overdueCount ? (
                    <span className={`${deskStyles.chip} ${deskStyles.chipAlert}`}>
                      {overdueCount} overdue
                    </span>
                  ) : null}
                  {todayTasks.length ? (
                    <span className={deskStyles.chip}>{todayTasks.length}</span>
                  ) : null}
                </header>
                <div className={deskStyles.panelBody}>
                  <h3 className={deskStyles.groupLabel}>
                    Focus now
                    <span className={deskStyles.chip}>{focusTasks.length}</span>
                  </h3>
                  {focusTasks.length ? (
                    <DeskTaskRows tasks={focusTasks} today={today} />
                  ) : (
                    <p className={deskStyles.groupEmpty}>Nothing overdue or due today.</p>
                  )}
                  {undatedTasks.length ? (
                    <details className={deskStyles.group}>
                      <summary>
                        No due date
                        <span className={deskStyles.chip}>{undatedTasks.length}</span>
                      </summary>
                      <DeskTaskRows tasks={undatedTasks} today={today} />
                    </details>
                  ) : null}
                  {upcoming.length ? (
                    <details className={deskStyles.group}>
                      <summary>
                        Upcoming
                        <span className={deskStyles.chip}>{upcoming.length}</span>
                      </summary>
                      <DeskTaskRows tasks={upcoming} today={today} />
                    </details>
                  ) : null}
                </div>
              </section>
            </div>
          </>
        }
      />
    </div>
  );
}

function Metric({
  icon,
  label,
  value,
  tone,
}: {
  icon: IconName;
  label: string;
  value: string;
  tone?: 'alert';
}) {
  return (
    <div className={deskStyles.metric}>
      <dt className={deskStyles.metricLabel}>
        <span className={deskStyles.metricIcon} aria-hidden="true">
          <Icon name={icon} size={13} />
        </span>
        {label}
      </dt>
      <dd className={`${deskStyles.metricValue} ${tone === 'alert' ? deskStyles.metricAlert : ''}`}>
        {value}
      </dd>
    </div>
  );
}

/** Today's commitment completion as a ring: calmer than a bar and readable at a glance. */
function ProgressRing({ done, total, percent }: { done: number; total: number; percent: number }) {
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className={deskStyles.ring}>
      <svg
        width="76"
        height="76"
        viewBox="0 0 76 76"
        role="img"
        aria-label={total ? `${done} of ${total} commitments done` : 'No commitments planned yet'}
      >
        <circle cx="38" cy="38" r={radius} className={deskStyles.ringTrack} />
        <circle
          cx="38"
          cy="38"
          r={radius}
          className={deskStyles.ringValue}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - percent / 100)}
          transform="rotate(-90 38 38)"
        />
      </svg>
      <div className={deskStyles.ringCenter} aria-hidden="true">
        {total ? (
          <>
            <span className={deskStyles.ringPercent}>{percent}%</span>
            <span className={deskStyles.ringCaption}>
              {done}/{total} done
            </span>
          </>
        ) : (
          <span className={deskStyles.ringCaption}>No plan</span>
        )}
      </div>
    </div>
  );
}

/** One plain sentence about the day, so the numbers below need no interpretation. */
function summarizeDay({
  committed,
  done,
  open,
  overdue,
}: {
  committed: number;
  done: number;
  open: number;
  overdue: number;
}) {
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
  if (committed && done === committed) return 'Every commitment is done. Well finished.';
  const parts = [
    committed ? `${done} of ${plural(committed, 'commitment')} done` : 'Nothing committed yet',
    open ? `${plural(open, 'open task')} waiting` : 'no open tasks waiting',
  ];
  const sentence = parts.join(', ');
  return overdue ? `${sentence}. ${plural(overdue, 'task')} overdue, start there.` : `${sentence}.`;
}
