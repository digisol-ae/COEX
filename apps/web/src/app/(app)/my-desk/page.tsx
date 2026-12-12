import { TodayCommitments } from '../team/overview/today';
import { loadDailyCommitments } from '@/modules/tasks/services/daily-commitment.service';
import { DeskTaskRows } from './focused-work';
import { deskStyles, glassPanel } from './desk-styles';
import { formatDate } from '@coex/shared/core/date-format';
import { formatMinutes } from '@coex/shared/time/week';
import { officeDate } from '@coex/shared/tasks/office-day';
import { asUser, requirePermission } from '@/lib/session';
import { listTasks } from '@/modules/tasks/services/task.service';
import { listMyDeskHistory } from '@/modules/tasks/services/desk.service';
import { MyDeskTabs } from './my-desk-tabs';
import { DeskIcon } from '@/components/ui/desk-icon';
import { TodayLayout } from './today-layout';
import { DeskGlyph } from './desk-icons';
import { HeroCard } from './hero-card';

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
            <div className="flex min-w-0 items-center gap-1.5">
              <h1 className="text-xl leading-tight font-semibold tracking-tight text-[var(--color-ink)]">
                My Desk
              </h1>
              {/* A button, not a bare icon, so the description also opens by keyboard focus and tap. */}
              <button
                type="button"
                className={`has-tooltip ${deskStyles.infoButton}`}
                aria-label="Your commitments, tasks and finished days"
                data-tooltip="Your commitments, tasks and finished days"
              >
                <DeskGlyph name="info" size={16} />
              </button>
            </div>
          </div>
        }
        historyContent={
          <section className={`${glassPanel} mb-4`} aria-labelledby="completed-work-title">
            <header className={deskStyles.panelHeader}>
              <span className={deskStyles.panelIcon} aria-hidden="true">
                <DeskGlyph name="completed" />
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
            <HeroCard
              eyebrow={`${weekday} · ${formatDate(data.daily.workDate)}`}
              greeting={greeting}
              name={firstName}
              summary={summary}
              progress={{ done: commitmentDone, total: commitmentTotal }}
              aside={
                commitmentTotal ? (
                  <ProgressRing done={commitmentDone} total={commitmentTotal} percent={percent} />
                ) : null
              }
              metrics={[
                { icon: 'open', label: 'Open tasks', value: String(todayTasks.length) },
                {
                  icon: 'overdue',
                  label: 'Overdue',
                  value: String(overdueCount),
                  tone: overdueCount ? 'alert' : undefined,
                },
                { icon: 'upcoming', label: 'Upcoming', value: String(upcoming.length) },
                ...(data.daily.activityAvailable
                  ? [
                      {
                        icon: 'timer' as const,
                        label: 'Time recorded',
                        value: formatMinutes(recordedMinutes),
                      },
                    ]
                  : []),
              ]}
            />
            <TodayLayout
              main={<TodayCommitments data={data.daily} personal />}
              sideTitle="My tasks"
              sideSubtitle="Not committed today · overdue first"
              sideCount={todayTasks.length + upcoming.length}
            >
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
            </TodayLayout>
          </>
        }
      />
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
  // Counts live in the metrics below; this line only says what to do next.
  if (committed && done === committed) return 'Every commitment is done. Well finished.';
  if (overdue) return 'Start with your overdue work, then move on to today’s plan.';
  if (committed) return 'Keep going with today’s plan.';
  if (open) return 'Choose the tasks you will finish today.';
  return 'Your desk is clear.';
}
