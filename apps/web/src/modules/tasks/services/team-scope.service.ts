import { TeamModel } from '@coex/shared/core/models/team.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import { SpaceModel } from '@coex/shared/tasks/models/space.model';
import { permissionsFor } from '@coex/shared/core/permissions';
import { repository } from '@/lib/repository';
import { getContext } from '@/lib/tenant-context';
import { connectToDatabase } from '@/lib/db';

export function activeTeamFilter() {
  return {
    status: 'active' as const,
    $or: [
      { endDate: '' },
      { endDate: null },
      { endDate: { $gte: new Date().toISOString().slice(0, 10) } },
    ],
  };
}
export async function actorTeamIds(leadershipOnly = false) {
  await connectToDatabase();
  const me = getContext().userId;
  const actor = await repository(UserModel).findById(me);
  if (
    !actor ||
    actor.status !== 'active' ||
    actor.mustChangePassword ||
    actor.role === 'client_contact' ||
    !permissionsFor(actor).has('task.read.own')
  )
    return [];
  const relations = [
    { managerIds: me },
    { captainIds: me },
    ...(leadershipOnly ? [] : [{ memberIds: me }]),
  ];
  const teams = await repository(TeamModel)
    .find({ $and: [activeTeamFilter(), { $or: relations }] })
    .select('_id');
  return teams.map((team) => team._id);
}
export async function hasTeamLeadership() {
  return (await actorTeamIds(true)).length > 0;
}
export async function ledProjectIds() {
  const teams = await actorTeamIds(true);
  return (
    await repository(SpaceModel)
      .find({ teamIds: { $in: teams }, isPersonal: { $ne: true } })
      .select('_id')
  ).map((space) => space._id);
}
/** Existing projects without team assignments keep their established visibility. */
export async function projectTeamFilter() {
  return {
    $or: [
      { teamIds: { $exists: false } },
      { teamIds: { $size: 0 } },
      { teamIds: { $in: await actorTeamIds() } },
    ],
  };
}
