import { permissionsFor, STAFF_ROLES } from '@coex/shared/core/permissions';
import { UserModel } from '@coex/shared/core/models/user.model';
import { TeamModel } from '@coex/shared/core/models/team.model';
import { officeDate } from '@coex/shared/tasks/office-day';
import { connectToDatabase } from '@/lib/db';
import { getContext } from '@/lib/tenant-context';
import { repository } from '@/lib/repository';
import { toObjectId } from '@/lib/ids';
import { listTasks } from '@/modules/tasks/services/task.service';
import { listSpaces } from '@/modules/tasks/services/space.service';
import {
  activeTeamFilter,
  actorTeamIds,
  ledProjectIds,
} from '@/modules/tasks/services/team-scope.service';
import { moduleAvailable } from './module-access.service';

export type MemberOverviewScope = { source: 'overview'; projectIds?: string[] };

export async function memberOverview(memberId: string, scope?: MemberOverviewScope) {
  await connectToDatabase();
  const context = getContext();
  const actor = await repository(UserModel).findById(context.userId);
  if (
    !actor ||
    actor.status !== 'active' ||
    actor.mustChangePassword ||
    actor.role === 'client_contact'
  )
    throw new Error('Member overview access denied.');
  const permissions = permissionsFor(actor);
  const overview = scope?.source === 'overview';
  const directoryAccess = permissions.has('user.read');
  const allWork = permissions.has('task.read.all');
  const ledTeams = permissions.has('task.read.own')
    ? new Set((await actorTeamIds(true)).map(String))
    : new Set<string>();
  if (
    overview ? !permissions.has('task.read.own') || (!allWork && !ledTeams.size) : !directoryAccess
  )
    throw new Error('Member overview access denied.');
  const member = await repository(UserModel)
    .findOne({ _id: toObjectId(memberId), role: { $in: [...STAFF_ROLES] }, status: 'active' })
    .select('name email title userLevel');
  if (!member) throw new Error('This team member is no longer available.');
  const teams = await repository(TeamModel)
    .find({
      $and: [
        activeTeamFilter(),
        {
          $or: [{ memberIds: member._id }, { captainIds: member._id }, { managerIds: member._id }],
        },
      ],
    })
    .select('name memberIds captainIds managerIds');
  const self = String(actor._id) === memberId;
  const sharedLeadership = teams.some((team) => ledTeams.has(String(team._id)));
  const canViewWork =
    (await moduleAvailable('tasks')) &&
    permissions.has('task.read.own') &&
    (self || allWork || sharedLeadership || (overview && ledTeams.size > 0));
  let projectScope: string[] | null =
    canViewWork && !allWork && (overview || !self) ? (await ledProjectIds()).map(String) : null;
  if (scope?.projectIds !== undefined) {
    if (!Array.isArray(scope.projectIds) || scope.projectIds.length > 500)
      throw new Error('Invalid project scope.');
    const requested = scope.projectIds.map((id) => String(toObjectId(id)));
    projectScope = projectScope ? projectScope.filter((id) => requested.includes(id)) : requested;
  }
  // Never query with an empty scope: an omitted/empty spaceIds filter means all spaces.
  const tasks =
    canViewWork && (!projectScope || projectScope.length)
      ? await listTasks({
          assigneeId: memberId,
          spaceIds: projectScope ?? undefined,
          includeClosed: true,
          personalWork: 'all',
        })
      : [];
  const spaces = canViewWork
    ? (await listSpaces()).filter(
        (space) =>
          space.status !== 'archived' && (!projectScope || projectScope.includes(space.id)),
      )
    : [];
  if (!directoryAccess && !sharedLeadership && !tasks.length && !allWork)
    throw new Error('This member is outside your reporting scope.');
  const taskProjectIds = new Set(tasks.map((task) => task.spaceId));
  const teamIds = new Set(teams.map((team) => String(team._id)));
  return {
    scopeLabel: overview
      ? 'Team Overview · Your reporting scope'
      : 'Work visible within your access',
    member: {
      id: memberId,
      name: member.name,
      email: member.email,
      title: member.title ?? '',
      level: member.userLevel === 'senior' ? 'Senior Team Member' : 'Team Member',
    },
    teams: teams
      .filter((team) => directoryAccess || allWork || ledTeams.has(String(team._id)))
      .map((team) => ({
        id: String(team._id),
        name: team.name,
        roles: [
          team.managerIds.some((id) => String(id) === memberId) ? 'Manager' : '',
          team.captainIds.some((id) => String(id) === memberId) ? 'Captain / Team Leader' : '',
          team.memberIds.some((id) => String(id) === memberId) ? 'Member' : '',
        ].filter(Boolean),
      })),
    canViewWork,
    tasks: tasks.map((task) => ({
      id: task.id,
      title: task.title,
      number: task.number,
      projectId: task.spaceId,
      projectName: task.spaceName,
      status: task.status,
      closed: task.isClosed,
      overdue: !task.isClosed && task.isOverdue,
      inProgress: !task.isClosed && /progress|doing|working/i.test(task.status),
      dueMonth: task.endAt ? officeDate(new Date(task.endAt)).slice(0, 7) : '',
      dueDate: task.endAt ? officeDate(new Date(task.endAt)) : '',
    })),
    projects: spaces
      .filter(
        (space) =>
          space.memberIds.includes(memberId) ||
          space.teamIds.some((id) => teamIds.has(id)) ||
          taskProjectIds.has(space.id),
      )
      .map((space) => ({
        id: space.id,
        name: space.name,
        connections: [
          space.memberIds.includes(memberId) ? 'Direct assignment' : '',
          space.teamIds.some((id) => teamIds.has(id)) ? 'Via team' : '',
          taskProjectIds.has(space.id) ? 'Assigned tasks' : '',
        ].filter(Boolean),
      })),
  };
}
export type MemberOverview = Awaited<ReturnType<typeof memberOverview>>;
