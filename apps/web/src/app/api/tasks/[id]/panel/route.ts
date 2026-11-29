import { ledProjectIds } from '@/modules/tasks/services/team-scope.service';
import { taskAssigneeIds } from '@coex/shared/tasks/assignees';
import { asUser, getSignedInUser } from '@/lib/session';
import {
  assignableUserIdsForSubtask,
  assignableUserIdsForTask,
  getTask,
  listTaskComments,
  mentionableForTask,
  sourceTicketFor,
  taskOrigin,
} from '@/modules/tasks/services/task.service';
import { loggedMinutesForTask, getRunningTimer } from '@/modules/time/services/time.service';

/**
 * The extra detail the slide over panel needs.
 *
 * The board already holds everything a card shows, so the panel opens with that and asks for the
 * rest: the description, the linked documents and the time logged. Fetching the whole task again
 * would make the panel wait to show anything, which is the exact feeling the panel exists to
 * avoid.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSignedInUser();

  if (user?.role === 'client_contact')
    return Response.json({ error: 'Not allowed.' }, { status: 403 });
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  if (!user.permissions.includes('task.read.own')) {
    return Response.json({ error: 'Not allowed.' }, { status: 403 });
  }

  const { id } = await params;

  const detail = await asUser(user, async () => {
    const task = await getTask(id);
    if (!task) return null;

    const isMine = taskAssigneeIds(task).includes(user.id);
    const seesEverything =
      user.permissions.includes('task.read.all') ||
      (!isMine && (await ledProjectIds()).some((id) => String(id) === String(task.spaceId)));

    if (!seesEverything && !isMine) return null;

    const timer = await getRunningTimer();

    return {
      description: task.description ?? null,
      tags: task.tags ?? [],
      documentLinks: (task.documentLinks ?? []).map((link) => ({
        id: String(link._id),
        url: link.url,
        title: link.title,
      })),
      loggedMinutes: await loggedMinutesForTask(id),
      timerRunning: timer?.kind === 'task' && timer?.itemId === id,
      assignableUserIds: await assignableUserIdsForTask(task),
      subtaskAssignableUserIds: await assignableUserIdsForSubtask(task),
      origin: await taskOrigin(task),
      // The compact Updates section: the history to expand and who can be @mentioned.
      comments: (await listTaskComments(id)).map((comment) => ({
        isSystem: comment.isSystem ?? false,
        attachments: comment.attachments,
        id: comment.id,
        body: comment.body,
        authorName: comment.authorName,
        createdAt: comment.createdAt.toISOString(),
        editedAt: comment.editedAt ? comment.editedAt.toISOString() : null,
      })),
      mentionable: await mentionableForTask(id),
      viewerId: user.id,
      sourceTicket: await sourceTicketFor(task).then((ticket) =>
        ticket ? { id: ticket.id, number: ticket.number } : null,
      ),
    };
  });

  if (!detail) return Response.json({ error: 'Not found.' }, { status: 404 });

  return Response.json(detail);
}
