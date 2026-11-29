import { loadMyFocus } from '@/modules/tasks/services/desk-focus.service';
import { DeskTaskRows, MyFocus } from './focused-work';
import { DeskIcon } from '@/components/ui/desk-icon';
import { officeDate } from '@coex/shared/tasks/office-day';
import { asUser, requirePermission } from '@/lib/session';
import { listTasks } from '@/modules/tasks/services/task.service';
import { listSpaces } from '@/modules/tasks/services/space.service';
import { listStaffUsers } from '@/modules/core/services/staff.service';
import { getRunningTimer } from '@/modules/time/services/time.service';
import { listMyDeskHistory, loadMyDesk } from '@/modules/tasks/services/desk.service';
import { PageHeader } from '@/components/ui';
import { MyDesk } from '../dashboard/my-desk';
import { TaskList } from '../tasks/task-list';
import { MyDeskTabs } from './my-desk-tabs';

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
    focus: await loadMyFocus(),
    desk: await loadMyDesk(),
    history: await listMyDeskHistory(),
    assignedTasks: await listTasks({
      assigneeId: user.id,
      includeClosed: true,
      personalWork: 'all',
    }),
    spaces: await listSpaces(),
    users: await listStaffUsers(),
    runningTimer: await getRunningTimer(),
  }));
  const focusedIds = new Set(data.focus.tasks.map((task) => task.id));
  const openAssigned = data.assignedTasks.filter(
    (task) => !task.isClosed && !focusedIds.has(task.id),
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
  const completed = [
    ...new Map(
      [...data.assignedTasks, ...data.focus.tasks]
        .filter((task) => task.isClosed)
        .map((task) => [task.id, task]),
    ).values(),
  ];
  const columnsBySpace = Object.fromEntries(data.spaces.map((space) => [space.id, space.statuses]));
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="My Desk"
        action={
          <span className="ml-auto inline-flex -scale-x-110 text-[var(--color-ink)]">
            <DeskIcon size={36} />
          </span>
        }
        description="Your tasks and the work you choose to focus on."
      />
      <MyDeskTabs
        initialTab={view}
        history={data.history}
        historyContent={
          <section className="mb-5 space-y-3">
            <h2 className="text-lg font-semibold">Completed work</h2>
            <DeskTaskRows tasks={completed} showAssignee />
          </section>
        }
        today={
          <>
            <div className="space-y-6">
              <MyFocus
                tasks={data.focus.tasks.filter((task) => !task.isClosed)}
                projects={data.focus.projects}
              />
              <section className="space-y-3" aria-labelledby="my-tasks-title">
                <h2 id="my-tasks-title" className="text-lg font-semibold">
                  My Tasks
                </h2>
                <DeskTaskRows tasks={todayTasks} />
                {upcoming.length ? (
                  <details className="rounded-lg border border-[var(--color-line)] p-3">
                    <summary className="cursor-pointer text-sm font-medium">
                      Upcoming ({upcoming.length})
                    </summary>
                    <div className="mt-3">
                      <DeskTaskRows tasks={upcoming} />
                    </div>
                  </details>
                ) : null}
              </section>
            </div>
            {data.desk.tasks.length ? (
              <details className="mt-6 rounded-lg border border-[var(--color-line)] p-4">
                <summary className="cursor-pointer font-semibold">Today&apos;s commitments</summary>
                <MyDesk
                  confirmedToday={data.history.some((item) => item.workDate === officeDate())}
                  tasks={data.desk.tasks}
                  score={data.desk.score}
                >
                  {data.desk.tasks.length ? (
                    <TaskList
                      tasks={data.desk.tasks}
                      users={data.users.map(({ id, name }) => ({ id, name }))}
                      columnsBySpace={columnsBySpace}
                      canManage={user.permissions.includes('task.manage')}
                      runningTaskId={
                        data.runningTimer?.kind === 'task' ? data.runningTimer.itemId : null
                      }
                      deskActionLabel="Remove"
                      hideAssignees
                    />
                  ) : null}
                </MyDesk>
              </details>
            ) : null}
          </>
        }
      />
    </div>
  );
}
