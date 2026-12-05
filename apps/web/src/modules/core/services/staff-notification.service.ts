import { UserModel } from '@coex/shared/core/models/user.model';
import { permissionsFor } from '@coex/shared/core/permissions';
import { StaffNotificationModel } from '@coex/shared/core/models/staff-notification.model';
import { connectToDatabase } from '@/lib/db';
import { getContext } from '@/lib/tenant-context';
import { getTask } from '@/modules/tasks/services/task.service';
import { workspaceModules } from './module-access.service';
import type { WorkspaceModule } from '@coex/shared/core/modules';

export async function listStaffNotifications() {
  await connectToDatabase();
  const { tenantId, userId } = getContext();
  const modules = await workspaceModules();
  const person = await UserModel.findOne({
    _id: userId,
    tenantId,
    status: 'active',
    deletedAt: null,
  });
  if (!person || person.role === 'client_contact') return [];
  const permissions = permissionsFor(person);
  const rows = await StaffNotificationModel.find({ tenantId, userId })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  const visible = [];
  for (const row of rows) {
    if (row.sourceModule && !modules[row.sourceModule as WorkspaceModule]) continue;
    if (row.sourceModule === 'tasks' && !permissions.has('task.read.own')) continue;
    const taskId = row.taskId
      ? String(row.taskId)
      : /^\/tasks\/([a-f\d]{24})(?:[/?#]|$)/i.exec(row.url)?.[1];
    if (taskId && !(await getTask(taskId))) continue;
    visible.push({
      id: String(row._id),
      title: row.title,
      body: row.body,
      url: row.url,
      read: Boolean(row.readAt),
      at: row.createdAt.toISOString(),
    });
  }
  return visible;
}
export async function markStaffNotificationsRead(ids: string[]) {
  await connectToDatabase();
  const { tenantId, userId } = getContext();
  await StaffNotificationModel.updateMany(
    {
      tenantId,
      userId,
      _id: { $in: ids.filter((id) => /^[a-f\d]{24}$/i.test(id)).slice(0, 50) },
      readAt: null,
    },
    { $set: { readAt: new Date() } },
  );
}
