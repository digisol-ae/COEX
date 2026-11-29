import { UserModel } from '@coex/shared/core/models/user.model';
import { permissionsFor } from '@coex/shared/core/permissions';
import { DeskFocusModel } from '@coex/shared/tasks/models/desk-focus.model';
import { connectToDatabase } from '@/lib/db';
import { toObjectId } from '@/lib/ids';
import { repository } from '@/lib/repository';
import { getContext } from '@/lib/tenant-context';
import { assertModuleAccess } from '@/modules/core/services/module-access.service';
import { listTasks } from './task.service';
import { getSpace, listSpaces, progressPercent } from './space.service';
import { ledProjectIds } from './team-scope.service';

async function focusActor() {
  await assertModuleAccess('tasks');
  await connectToDatabase();
  const actor = await repository(UserModel).findById(getContext().userId);
  if (
    !actor ||
    actor.status !== 'active' ||
    actor.mustChangePassword ||
    actor.role === 'client_contact' ||
    !permissionsFor(actor).has('task.read.own')
  )
    throw new Error('Work access denied.');
  return actor;
}

export async function listMyFocusKeys() {
  await focusActor();
  const { tenantId, userId } = getContext();
  const rows = await DeskFocusModel.find({ tenantId, userId }).select('kind itemId').lean();
  return rows.map((row) => `${row.kind}:${String(row.itemId)}`);
}

export async function setMyFocus(kind: 'task' | 'project', itemId: string, selected: boolean) {
  const actor = await focusActor();
  if (!['task', 'project'].includes(kind) || typeof selected !== 'boolean')
    throw new Error('Invalid focus selection.');
  const { tenantId, userId } = getContext();
  const filter = { tenantId, userId, kind, itemId: toObjectId(itemId) };
  if (!selected) {
    await DeskFocusModel.deleteMany(filter);
    return;
  }
  if (kind === 'task') {
    if (!(await listTasks({ ids: [itemId], includeClosed: true, personalWork: 'all' })).length)
      throw new Error('This task is not available to you.');
  } else {
    const project = await getSpace(itemId);
    const canViewProject =
      permissionsFor(actor).has('task.read.all') ||
      (await ledProjectIds()).some((id) => String(id) === itemId);
    if (!project || project.isPersonal || project.status === 'archived' || !canViewProject)
      throw new Error('This project is not available to you.');
  }
  await DeskFocusModel.updateOne(filter, { $setOnInsert: filter }, { upsert: true });
}

export async function loadMyFocus() {
  const actor = await focusActor();
  const { tenantId, userId } = getContext();
  const rows = await DeskFocusModel.find({ tenantId, userId }).sort({ createdAt: 1 }).lean();
  const taskIds = rows.filter((row) => row.kind === 'task').map((row) => String(row.itemId));
  const projectIds = new Set(
    rows.filter((row) => row.kind === 'project').map((row) => String(row.itemId)),
  );
  // Reapply current visibility every read: pinning never retains withdrawn access.
  const tasks = taskIds.length
    ? await listTasks({ ids: taskIds, includeClosed: true, personalWork: 'all' })
    : [];
  const allowed = permissionsFor(actor).has('task.read.all')
    ? null
    : new Set((await ledProjectIds()).map(String));
  const projects = projectIds.size
    ? (await listSpaces()).filter(
        (project) =>
          projectIds.has(project.id) &&
          project.status !== 'archived' &&
          (!allowed || allowed.has(project.id)),
      )
    : [];
  const projectTasks = projects.length
    ? await listTasks({
        spaceIds: projects.map((project) => project.id),
        includeClosed: true,
        personalWork: 'all',
      })
    : [];
  return {
    tasks,
    projects: projects.map((project) => {
      const visible = projectTasks.filter((task) => task.spaceId === project.id);
      return {
        id: project.id,
        name: project.name,
        progress: progressPercent(visible),
        openCount: visible.filter((task) => !task.isClosed).length,
        overdueCount: visible.filter((task) => !task.isClosed && task.isOverdue).length,
      };
    }),
  };
}
