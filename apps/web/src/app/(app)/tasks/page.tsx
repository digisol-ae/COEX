import { hasTeamLeadership } from '@/modules/tasks/services/team-scope.service';
import { parallel } from '@/lib/parallel';
import { asUser, requirePermission } from '@/lib/session';
import { listTasks } from '@/modules/tasks/services/task.service';
import { listSpaces } from '@/modules/tasks/services/space.service';
import { getRunningTimer } from '@/modules/time/services/time.service';
import { listStaffUsers } from '@/modules/core/services/staff.service';
import { PageHeader, Notice } from '@/components/ui';
import { TaskFilters } from './filters';
import { TaskList } from './task-list';
import { listFolders } from '@/modules/tasks/services/folder.service';
import { NewTaskPopup } from './new-task-popup';

export const metadata = { title: 'Tasks & Priorities · Worktello' };

/**
 * Every visible task, newest created first, with shareable deadline and creation-date filters.
 *
 * Filters stay in the address bar so a view can be bookmarked. An agent sees their own work; a
 * manager sees the tenant, and the service enforces that rather than the page hiding a link.
 */
export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{
    create?: string;
    mine?: string;
    personalWork?: string;
    overdue?: string;
    dueToday?: string;
    createdFrom?: string;
    createdTo?: string;
    unassigned?: string;
    assignedByMe?: string;
    createdByMe?: string;
    closed?: string;
    space?: string | string[];
    assignee?: string | string[];
  }>;
}) {
  const actor = await requirePermission('task.read.own');
  const params = await searchParams;

  const validDay = (day?: string) =>
    !day ||
    (/^\d{4}-\d{2}-\d{2}$/.test(day) &&
      Number.isFinite(new Date(day + 'T12:00:00Z').getTime()) &&
      new Date(day + 'T12:00:00Z').toISOString().slice(0, 10) === day);
  const creationDateError =
    !validDay(params.createdFrom) || !validDay(params.createdTo)
      ? 'Choose valid creation dates.'
      : params.createdFrom && params.createdTo && params.createdFrom > params.createdTo
        ? 'Created From must be on or before To.'
        : '';
  const seesEverything =
    actor.permissions.includes('task.read.all') || (await asUser(actor, hasTeamLeadership));
  const ids = (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value : value ? [value] : []).filter((id) =>
      /^[0-9a-f]{24}$/i.test(id),
    );
  const spaceIds = ids(params.space);
  // Choosing other people is for those who can see every task; everyone else stays on their own.
  const assigneeIds = seesEverything ? ids(params.assignee) : [];
  const assignedByMe = params.assignedByMe === '1';
  const createdByMe = params.createdByMe === '1';
  // Work I handed to others is by definition not (only) my own, so it replaces "Mine".
  const mine =
    !assignedByMe &&
    !createdByMe &&
    assigneeIds.length === 0 &&
    (params.mine === '1' || !seesEverything);

  const { tasks, spaces, users, folders, runningTimer } = await asUser(actor, () =>
    parallel({
      tasks: creationDateError
        ? Promise.resolve([])
        : listTasks({
            personalWork: mine
              ? params.personalWork === 'done'
                ? 'done'
                : params.personalWork === 'all'
                  ? 'all'
                  : 'active'
              : 'all',
            assigneeId: mine ? actor.id : undefined,
            assigneeIds,
            spaceIds,
            overdueOnly: params.overdue === '1' && params.dueToday !== '1',
            dueTodayOnly: params.dueToday === '1',
            createdFrom: params.createdFrom,
            createdTo: params.createdTo,
            sortBy: 'createdDesc',
            unassignedOnly: params.unassigned === '1',
            assignedById: assignedByMe ? actor.id : undefined,
            createdById: createdByMe ? actor.id : undefined,
            includeClosed: params.closed === '1',
          }),
      // Status can be changed from this list, and each space configures its own columns, so the
      // picker needs to know which columns belong to the space the task is in.
      spaces: listSpaces(),
      users: listStaffUsers(),
      folders: listFolders(),
      runningTimer: getRunningTimer(),
    }),
  );

  const columnsBySpace = Object.fromEntries(spaces.map((space) => [space.id, space.statuses]));

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Tasks & Priorities"
        description={
          mine
            ? params.closed !== '1' &&
              !params.overdue &&
              !params.dueToday &&
              !params.createdFrom &&
              !params.createdTo &&
              !params.unassigned
              ? `${tasks.length} open task${tasks.length === 1 ? '' : 's'} assigned to you. The Tasks badge counts this list.`
              : 'The work assigned to you, with your selected filters.'
            : createdByMe
              ? 'Tasks you created, so you can follow them up when nobody has answered.'
              : assignedByMe
                ? 'Tasks you assigned to other people. Assignments made before 1 October 2026 were not recorded.'
                : 'Open tasks across your projects, newest created first.'
        }
        action={
          actor.permissions.includes('task.manage') ? (
            <NewTaskPopup
              key={params.create}
              defaultOpen={Boolean(params.create)}
              spaces={spaces.map((space) => ({ id: space.id, name: space.name }))}
              folders={folders.map((folder) => ({
                id: folder.id,
                spaceId: folder.spaceId,
                name: folder.name,
              }))}
              users={users.map((user) => ({ id: user.id, name: user.name }))}
            />
          ) : undefined
        }
      />

      <TaskFilters
        personalWork={
          params.personalWork === 'done' ? 'done' : params.personalWork === 'all' ? 'all' : 'active'
        }
        mine={mine}
        overdue={params.overdue === '1' && params.dueToday !== '1'}
        dueToday={params.dueToday === '1'}
        createdFrom={validDay(params.createdFrom) ? (params.createdFrom ?? '') : ''}
        createdTo={validDay(params.createdTo) ? (params.createdTo ?? '') : ''}
        unassigned={params.unassigned === '1'}
        assignedByMe={assignedByMe}
        createdByMe={createdByMe}
        closed={params.closed === '1'}
        canSeeAll={seesEverything}
        spaces={spaces.map((space) => ({ id: space.id, name: space.name }))}
        users={users
          .filter((user) => user.status === 'active')
          .map((user) => ({ id: user.id, name: user.name }))}
        selectedSpaceIds={spaceIds}
        selectedAssigneeIds={assigneeIds}
      />

      {creationDateError ? <Notice tone="alert">{creationDateError}</Notice> : null}
      <div className="mt-4">
        <TaskList
          tasks={tasks}
          orderByCreation
          users={users.map((user) => ({ id: user.id, name: user.name }))}
          columnsBySpace={columnsBySpace}
          canManage={actor.permissions.includes('task.manage')}
          runningTaskId={runningTimer?.kind === 'task' ? runningTimer.itemId : null}
        />
      </div>
    </div>
  );
}
