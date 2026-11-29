import { UserModel } from '@coex/shared/core/models/user.model';
import { permissionsFor } from '@coex/shared/core/permissions';
import { TaskModel } from '@coex/shared/tasks/models/task.model';
import { TeamModel } from '@coex/shared/core/models/team.model';
import { SpaceModel } from '@coex/shared/tasks/models/space.model';
import { repository } from '@/lib/repository';
import { getContext } from '@/lib/tenant-context';
import { connectToDatabase } from '@/lib/db';
import { listTasks } from './task.service';
import { activeTeamFilter } from './team-scope.service';
import { assertModuleAccess } from '@/modules/core/services/module-access.service';
export async function myConnectedWork() {
  await assertModuleAccess('tasks');
  await connectToDatabase();
  const actor = getContext().userId;
  const user = await repository(UserModel).findById(actor);
  if (
    !user ||
    user.status !== 'active' ||
    user.mustChangePassword ||
    user.role === 'client_contact' ||
    !permissionsFor(user).has('task.read.own')
  )
    throw new Error('Work access denied.');
  const teams = await repository(TeamModel)
    .find({ $and: [activeTeamFilter(), { $or: [{ managerIds: actor }, { captainIds: actor }] }] })
    .select('_id managerIds captainIds');
  const projects = await repository(SpaceModel)
    .find({
      teamIds: { $in: teams.map((team) => team._id) },
      isPersonal: { $ne: true },
      status: { $ne: 'archived' },
    })
    .select('_id teamIds');
  const rows = await repository(TaskModel)
    .find({
      $or: [
        { assigneeIds: actor },
        { 'subtasks.assigneeId': actor },
        { watcherIds: actor },
        { 'review.reviewerId': actor },
        { createdById: actor },
        { spaceId: { $in: projects.map((project) => project._id) } },
      ],
    })
    .select('_id spaceId assigneeIds subtasks.assigneeId watcherIds review.reviewerId createdById');
  const relations = new Map(
    rows.map((task) => {
      const connections: string[] = [];
      const me = String(actor);
      if (
        task.assigneeIds.some((id) => String(id) === me) ||
        task.subtasks.some((sub) => String(sub.assigneeId) === me)
      )
        connections.push('Assignee');
      const project = projects.find((project) => String(project._id) === String(task.spaceId));
      const relatedTeams = teams.filter((team) =>
        project?.teamIds.some((id) => String(id) === String(team._id)),
      );
      if (relatedTeams.some((team) => team.managerIds.some((id) => String(id) === me)))
        connections.push('Manager');
      if (relatedTeams.some((team) => team.captainIds.some((id) => String(id) === me)))
        connections.push('Team Leader');
      if (task.watcherIds.some((id) => String(id) === me)) connections.push('Following');
      if (String(task.review?.reviewerId) === me) connections.push('Reviewer');
      if (String(task.createdById) === me) connections.push('Creator');
      return [String(task._id), connections] as const;
    }),
  );
  // Existing project, folder and personal-work privacy rules are always applied by listTasks.
  const visible = await listTasks({
    ids: rows.map((row) => String(row._id)),
    includeClosed: true,
    personalWork: 'all',
  });
  return visible.map((task) => ({ ...task, connections: relations.get(task.id) ?? [] }));
}
