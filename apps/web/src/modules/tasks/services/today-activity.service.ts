import { TimeEntryModel } from '@coex/shared/time/models/time-entry.model';
import { TicketModel } from '@coex/shared/tickets/models/ticket.model';
import { startOfDay } from '@coex/shared/time/week';
import { nextOfficeDate, officeInstant } from '@coex/shared/tasks/office-day';
import { permissionsFor, type PermissionHolder } from '@coex/shared/core/permissions';
import { getContext } from '@/lib/tenant-context';
import { toObjectId } from '@/lib/ids';
import { moduleAvailable } from '@/modules/core/services/module-access.service';
import type { TaskSummary } from './task.service';

export type TodayRecordedWork = {
  kind: 'task' | 'ticket';
  itemId: string;
  number: string;
  title: string;
  status: string;
  minutes: number;
  running: boolean;
  lastRecordedAt: string;
};

/** The caller supplies the already-authorized roster and task set, never client-provided IDs. */
export async function todayRecordedWork(
  person: PermissionHolder,
  members: string[],
  visibleTasks: TaskSummary[],
  workDate: string,
  ownOnly: boolean,
): Promise<Map<string, TodayRecordedWork[]> | null> {
  const permissions = permissionsFor(person);
  if (!ownOnly && !permissions.has('timesheet.read.all')) return null;
  const { tenantId, userId } = getContext();
  const ids = ownOnly ? members.filter((id) => id === String(userId)) : members;
  if (!ids.length) return new Map();
  const tasks = new Map(visibleTasks.map((t) => [t.id, t]));
  const entries = await TimeEntryModel.find({
    tenantId,
    deletedAt: null,
    userId: { $in: ids.map(toObjectId) },
    workDate: {
      $gte: startOfDay(new Date(workDate)),
      $lt: startOfDay(new Date(nextOfficeDate(workDate))),
    },
  }).lean();
  const ticketsAllowed = permissions.has('ticket.read.own') && (await moduleAvailable('tickets'));
  const tickets = ticketsAllowed
    ? await TicketModel.find({
        tenantId,
        deletedAt: null,
        _id: { $in: entries.flatMap((entry) => (entry.ticketId ? [entry.ticketId] : [])) },
        ...(permissions.has('ticket.read.all') ? {} : { assigneeId: userId }),
      })
        .select('number subject status')
        .lean()
    : [];
  const ticketById = new Map(tickets.map((t) => [String(t._id), t]));
  const grouped = new Map<string, Map<string, TodayRecordedWork>>();
  const dayStart = officeInstant(workDate, 0, 0, 0).getTime();
  const now = Date.now();
  for (const entry of entries) {
    const kind = entry.taskId ? 'task' : 'ticket';
    const itemId = String(entry.taskId ?? entry.ticketId);
    const task = kind === 'task' ? tasks.get(itemId) : undefined;
    const ticket = kind === 'ticket' ? ticketById.get(itemId) : undefined;
    if (!task && !ticket) continue;
    const id = String(entry.userId);
    const items = grouped.get(id) ?? new Map<string, TodayRecordedWork>();
    const key = `${kind}:${itemId}`,
      earlier = items.get(key);
    const minutes = entry.running
      ? Math.max(
          0,
          Math.floor(
            (now - Math.max(dayStart, (entry.startedAt ?? entry.createdAt).getTime())) / 60_000,
          ),
        )
      : Math.max(0, entry.minutes ?? 0);
    const at = entry.running
      ? (entry.startedAt ?? entry.createdAt)
      : (entry.endedAt ?? entry.startedAt ?? entry.updatedAt ?? entry.createdAt);
    items.set(key, {
      kind,
      itemId,
      number: task?.number ?? ticket!.number,
      title: task?.title ?? ticket!.subject,
      status: task?.status ?? ticket!.status,
      minutes: (earlier?.minutes ?? 0) + minutes,
      running: Boolean(earlier?.running || entry.running),
      lastRecordedAt:
        earlier && earlier.lastRecordedAt > at.toISOString()
          ? earlier.lastRecordedAt
          : at.toISOString(),
    });
    grouped.set(id, items);
  }
  return new Map(
    ids.map((id) => [
      id,
      [...(grouped.get(id)?.values() ?? [])].sort(
        (a, b) =>
          Number(b.running) - Number(a.running) || b.lastRecordedAt.localeCompare(a.lastRecordedAt),
      ),
    ]),
  );
}
