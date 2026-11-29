import { visibleSpaceFilter } from './space.service';
import { visibleFolderFilter } from './folder.service';
import { actorHasPermission } from './access.service';
import { ledProjectIds } from './team-scope.service';
import { moduleAvailable } from '@/modules/core/services/module-access.service';
import { connectToDatabase } from '@/lib/db';
import { toObjectId } from '@/lib/ids';
import { getContext } from '@/lib/tenant-context';
import { TaskModel } from '@coex/shared/tasks/models/task.model';
import { SpaceModel } from '@coex/shared/tasks/models/space.model';
import { listStaffUsers } from '@/modules/core/services/staff.service';
import { TimeEntryModel } from '@coex/shared/time/models/time-entry.model';
import { endOfWeek, startOfWeek } from '@coex/shared/time/week';

/**
 * The numbers behind the dashboard.
 *
 * Counts run as countDocuments against indexed fields rather than loading tasks and counting in
 * memory, so the screen stays fast as the task count grows. The dashboard is the first screen
 * after login, which means it has to be quick every single time.
 */

export interface DashboardTiles {
  open: number;
  overdue: number;
  dueToday: number;
  unassigned: number;
  blocked: number;
}

export interface GroupCount {
  label: string;
  count: number;
  id: string;
}

export interface DashboardData {
  tiles: DashboardTiles;
  bySpace: GroupCount[];
  byAssignee: GroupCount[];
  ageing: { number: string; title: string; days: number; id: string }[];
  /** Time logged this week against the estimate on the same open work. */
  week: { loggedMinutes: number; estimatedMinutes: number };
}

function startOfToday(): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function endOfToday(): Date {
  const date = new Date();
  date.setHours(23, 59, 59, 999);
  return date;
}

export async function loadDashboard(scope: {
  /** An agent sees only their own work, a manager and above see the whole tenant. */
  onlyAssigneeId?: string;
}): Promise<DashboardData> {
  if (!(await moduleAvailable('tasks')))
    return {
      tiles: { open: 0, overdue: 0, dueToday: 0, unassigned: 0, blocked: 0 },
      bySpace: [],
      byAssignee: [],
      ageing: [],
      week: { loggedMinutes: 0, estimatedMinutes: 0 },
    };
  await connectToDatabase();

  const { tenantId } = getContext();

  const visibility = [await visibleSpaceFilter('spaceId'), await visibleFolderFilter()];
  if (!scope.onlyAssigneeId && !(await actorHasPermission('task.read.all')))
    visibility.push({ spaceId: { $in: await ledProjectIds() } });
  const base: Record<string, unknown> = {
    tenantId,
    deletedAt: null,
    isClosed: false,
    $and: visibility,
  };
  const visibleTaskIds = await TaskModel.find({
    tenantId,
    deletedAt: null,
    $and: visibility,
  }).select('_id');
  if (scope.onlyAssigneeId) {
    const assigneeId = toObjectId(scope.onlyAssigneeId);
    base.$or = [{ assigneeIds: assigneeId }, { 'subtasks.assigneeId': assigneeId }];
  }

  const [open, overdue, dueToday, unassigned, blocked] = await Promise.all([
    TaskModel.countDocuments(base),
    TaskModel.countDocuments({ ...base, endAt: { $lt: new Date() } }),
    TaskModel.countDocuments({ ...base, endAt: { $gte: startOfToday(), $lte: endOfToday() } }),
    TaskModel.countDocuments({ ...base, assigneeIds: { $size: 0 } }),
    TaskModel.countDocuments({ ...base, status: 'Blocked' }),
  ]);

  const spaces = await SpaceModel.find({ tenantId, deletedAt: null }).sort({ name: 1 });

  const [users, spaceCounts, assigneeCounts] = await Promise.all([
    listStaffUsers({ activeOnly: true }),
    TaskModel.aggregate<{ _id: import('mongoose').Types.ObjectId; count: number }>([
      { $match: base },
      { $group: { _id: '$spaceId', count: { $sum: 1 } } },
    ]),
    TaskModel.aggregate<{ _id: import('mongoose').Types.ObjectId; count: number }>([
      { $match: base },
      // Match the task list's assignee filter, including delegated subtasks. One task counts
      // once per person even if they own both the task and several subtasks.
      {
        $project: {
          assigneeIds: {
            $setUnion: [
              { $ifNull: ['$assigneeIds', []] },
              {
                $filter: {
                  input: {
                    $map: {
                      input: { $ifNull: ['$subtasks', []] },
                      as: 'subtask',
                      in: '$$subtask.assigneeId',
                    },
                  },
                  as: 'assignee',
                  cond: { $ne: ['$$assignee', null] },
                },
              },
            ],
          },
        },
      },
      { $unwind: '$assigneeIds' },
      { $group: { _id: '$assigneeIds', count: { $sum: 1 } } },
    ]),
  ]);
  const perSpace = new Map(spaceCounts.map((row) => [String(row._id), row.count]));
  const perPerson = new Map(assigneeCounts.map((row) => [String(row._id), row.count]));
  const bySpace = spaces.map((space) => ({
    id: String(space._id),
    label: space.name,
    count: perSpace.get(String(space._id)) ?? 0,
  }));
  const byAssignee = users.map((user) => ({
    id: user.id,
    label: user.name,
    count: perPerson.get(user.id) ?? 0,
  }));

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const stale = await TaskModel.find({ ...base, lastActivityAt: { $lt: sevenDaysAgo } })
    .sort({ lastActivityAt: 1 })
    .limit(10);

  const weekStart = startOfWeek(new Date());

  const [loggedThisWeek] = await TimeEntryModel.aggregate<{ minutes: number }>([
    {
      $match: {
        tenantId,
        deletedAt: null,
        workDate: { $gte: weekStart, $lt: endOfWeek(new Date()) },
        taskId: { $in: visibleTaskIds.map((task) => task._id) },
        ...(!(await moduleAvailable('tickets')) ? { ticketId: null } : {}),
        ...(scope.onlyAssigneeId ? { userId: toObjectId(scope.onlyAssigneeId) } : {}),
      },
    },
    { $group: { _id: null, minutes: { $sum: '$minutes' } } },
  ]);

  const [estimated] = await TaskModel.aggregate<{ minutes: number }>([
    { $match: { ...base, estimateMinutes: { $gt: 0 } } },
    { $group: { _id: null, minutes: { $sum: '$estimateMinutes' } } },
  ]);

  return {
    week: {
      loggedMinutes: loggedThisWeek?.minutes ?? 0,
      estimatedMinutes: estimated?.minutes ?? 0,
    },
    tiles: { open, overdue, dueToday, unassigned, blocked },
    bySpace: bySpace.filter((row) => row.count > 0),
    byAssignee: byAssignee.filter((row) => row.count > 0).sort((a, b) => b.count - a.count),
    ageing: stale.map((task) => ({
      id: String(task._id),
      number: task.number,
      title: task.title,
      days: Math.floor(
        (Date.now() - (task.lastActivityAt ?? task.updatedAt).getTime()) / (24 * 60 * 60 * 1000),
      ),
    })),
  };
}
