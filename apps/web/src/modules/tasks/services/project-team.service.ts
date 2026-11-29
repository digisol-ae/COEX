import { z } from 'zod';
import { Types } from 'mongoose';
import { UserModel } from '@coex/shared/core/models/user.model';
import { TeamModel } from '@coex/shared/core/models/team.model';
import { SpaceModel } from '@coex/shared/tasks/models/space.model';
import { repository } from '@/lib/repository';
import { getContext } from '@/lib/tenant-context';
import { connectToDatabase } from '@/lib/db';
import { recordAudit } from '@/modules/core/services/audit.service';
import { assertModuleAccess, moduleAvailable } from '@/modules/core/services/module-access.service';
import { permissionsFor } from '@coex/shared/core/permissions';
import { TaskModel } from '@coex/shared/tasks/models/task.model';
import { taskAssigneeIds } from '@coex/shared/tasks/assignees';

async function requireAdmin() {
  await connectToDatabase();
  await assertModuleAccess('tasks');
  const actor = await repository(UserModel).findById(getContext().userId);
  if (
    !actor ||
    actor.status !== 'active' ||
    actor.mustChangePassword ||
    !['platform_admin', 'tenant_admin'].includes(actor.role) ||
    !permissionsFor(actor).has('user.manage') ||
    !permissionsFor(actor).has('task.read.all')
  )
    throw new Error('A workspace administrator must assign project teams.');
}
export async function projectTeamAssignments() {
  if (!(await moduleAvailable('tasks'))) return [];
  await requireAdmin();
  const rows = await repository(SpaceModel)
    .find({ isPersonal: { $ne: true }, status: { $ne: 'archived' } })
    .select('name teamIds teamScopeRevision memberIds')
    .sort({ name: 1 });
  return rows.map((row) => ({
    id: String(row._id),
    name: row.name,
    teamIds: row.teamIds.map(String),
    revision: row.teamScopeRevision ?? 0,
    private: row.memberIds.length > 0,
  }));
}
/** Same administrator boundary as assignment; expose only team selector fields. */
export async function projectTeamChoices(projectId?: string) {
  await requireAdmin();
  const project = projectId
    ? await repository(SpaceModel)
        .findOne({
          _id: projectId,
          isPersonal: { $ne: true },
          status: { $ne: 'archived' },
        })
        .select('teamIds')
    : null;
  if (projectId && !project) throw new Error('Project not found.');
  const teams = await repository(TeamModel)
    .find({
      ...(project ? { $or: [{ status: 'active' }, { _id: { $in: project.teamIds } }] } : {}),
    })
    .select('name status endDate')
    .sort({ name: 1 });
  return teams.map((team) => ({
    id: String(team._id),
    name: team.name,
    status: team.status,
    expired: Boolean(team.endDate && team.endDate < new Date().toISOString().slice(0, 10)),
  }));
}
export async function assignProjectTeams(projectId: string, revision: number, teamIds: string[]) {
  await requireAdmin();
  const data = z
    .object({
      projectId: z.string().regex(/^[a-f\d]{24}$/i),
      revision: z.number().int().nonnegative(),
      teamIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(100),
    })
    .parse({ projectId, revision, teamIds });
  const selected = [...new Set(data.teamIds.map((id) => new Types.ObjectId(id).toHexString()))];
  const db = await connectToDatabase();
  await db.connection.transaction(async (session) => {
    const project = await repository(SpaceModel).findOne(
      { _id: data.projectId, isPersonal: { $ne: true }, status: { $ne: 'archived' } },
      { session },
    );
    if (!project || (project.teamScopeRevision ?? 0) !== revision)
      throw new Error('This project changed. Reload before assigning teams.');
    const teams = await repository(TeamModel).find(
      {
        _id: { $in: selected },
        status: 'active',
        $or: [
          { endDate: '' },
          { endDate: null },
          { endDate: { $gte: new Date().toISOString().slice(0, 10) } },
        ],
      },
      { session },
    );
    if (teams.length !== selected.length)
      throw new Error('Choose active teams from this workspace.');
    if (selected.length) {
      const allowed = new Set(
        teams.flatMap((team) =>
          [...team.memberIds, ...team.captainIds, ...team.managerIds].map(String),
        ),
      );
      const openWork = await repository(TaskModel)
        .find({ spaceId: project._id, isClosed: false }, { session })
        .select('assigneeIds subtasks.assigneeId');
      if (openWork.some((task) => taskAssigneeIds(task).some((id) => !allowed.has(id))))
        throw new Error(
          'Open work is assigned outside the selected teams. Reassign it or include the relevant team first.',
        );
    }
    const saved = await repository(SpaceModel).updateOne(
      {
        _id: project._id,
        $or: [
          { teamScopeRevision: revision },
          ...(revision === 0 ? [{ teamScopeRevision: { $exists: false } }] : []),
        ],
      },
      {
        $set: { teamIds: selected.map((id) => new Types.ObjectId(id)) },
        $inc: { teamScopeRevision: 1 },
      },
      { session },
    );
    if (!saved) throw new Error('This project changed. Reload before assigning teams.');
    await recordAudit(
      {
        action: 'space.teams.assigned',
        entityType: 'Space',
        entityId: project._id,
        before: { teamIds: project.teamIds.map(String) },
        after: { teamIds: selected },
      },
      session,
    );
  });
}

/** Validate the initial scope before inserting a project; never create a workspace-visible interim record. */
export async function projectTeamsForCreation(ids: string[]) {
  await requireAdmin();
  const selected = [
    ...new Set(
      z
        .array(z.string().regex(/^[a-f\d]{24}$/i))
        .max(100)
        .parse(ids),
    ),
  ].map((id) => new Types.ObjectId(id));
  const teams = await repository(TeamModel).find({
    _id: { $in: selected },
    status: 'active',
    $or: [
      { endDate: '' },
      { endDate: null },
      { endDate: { $gte: new Date().toISOString().slice(0, 10) } },
    ],
  });
  if (teams.length !== selected.length) throw new Error('Choose active teams from this workspace.');
  return selected;
}
