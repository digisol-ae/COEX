import { z } from 'zod';
import { Types, type ClientSession } from 'mongoose';
import { UserModel } from '@coex/shared/core/models/user.model';
import { TeamModel } from '@coex/shared/core/models/team.model';
import { permissionsFor, STAFF_ROLES } from '@coex/shared/core/permissions';
import { connectToDatabase } from '@/lib/db';
import { repository } from '@/lib/repository';
import { getContext } from '@/lib/tenant-context';
import { recordAudit } from './audit.service';

const objectId = z
  .string()
  .regex(/^[a-f\d]{24}$/i)
  .transform((id) => new Types.ObjectId(id).toHexString());
const ids = z
  .array(objectId)
  .max(500)
  .transform((values) => [...new Set(values)]);
const date = z
  .string()
  .refine(
    (value) =>
      !value ||
      (/^\d{4}-\d{2}-\d{2}$/.test(value) &&
        Number.isFinite(new Date(`${value}T00:00:00Z`).getTime()) &&
        new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value),
    'Choose a valid end date.',
  );
export const TeamInput = z.object({
  id: objectId.optional(),
  revision: z.number().int().nonnegative().optional(),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).default(''),
  department: z.string().trim().max(100).default(''),
  status: z.enum(['draft', 'active', 'archived']).default('draft'),
  memberIds: ids.default([]),
  captainIds: ids.default([]),
  managerIds: ids.default([]),
  primaryManagerId: z.union([objectId, z.literal('')]).default(''),
  backupManagerId: z.union([objectId, z.literal('')]).default(''),
  endDate: date.default(''),
});
export type TeamInputData = z.input<typeof TeamInput>;
export interface TeamPerson {
  id: string;
  name: string;
  title: string;
  userLevel: 'member' | 'senior';
  primaryTeamId?: string;
  version: number;
  available: boolean;
  workspaceRole: string;
}
export interface TeamSummary {
  id: string;
  revision: number;
  name: string;
  description: string;
  department: string;
  status: 'draft' | 'active' | 'archived';
  memberIds: string[];
  captainIds: string[];
  managerIds: string[];
  primaryManagerId: string;
  backupManagerId: string;
  endDate: string;
  expired: boolean;
}

async function actor(manage = false, session?: ClientSession) {
  await connectToDatabase();
  const user = await repository(UserModel).findById(getContext().userId, { session });
  if (
    !user ||
    user.status !== 'active' ||
    user.mustChangePassword ||
    user.role === 'client_contact' ||
    !permissionsFor(user).has(manage ? 'user.manage' : 'tenant.read')
  )
    throw new Error('You do not have access to team structure.');
  return user;
}
function summary(row: InstanceType<typeof TeamModel>): TeamSummary {
  return {
    id: String(row._id),
    revision: row.revision,
    name: row.name,
    description: row.description,
    department: row.department,
    status: row.status,
    memberIds: row.memberIds.map(String),
    captainIds: row.captainIds.map(String),
    managerIds: row.managerIds.map(String),
    primaryManagerId: row.primaryManagerId ? String(row.primaryManagerId) : '',
    backupManagerId: row.backupManagerId ? String(row.backupManagerId) : '',
    endDate: row.endDate,
    expired: Boolean(row.endDate && row.endDate < new Date().toISOString().slice(0, 10)),
  };
}

/** Directory data only: a team assignment never adds any existing global access permission. */
export async function teamStructure(view: 'mine' | 'all' = 'mine') {
  const user = await actor();
  const permissions = permissionsFor(user);
  const canManage = permissions.has('user.manage');
  const canViewAll = canManage || permissions.has('user.read');
  if (view === 'all' && !canViewAll)
    throw new Error('All-teams directory access is not available.');
  const rows = await repository(TeamModel)
    .find(
      view === 'all'
        ? {}
        : {
            status: { $ne: 'archived' },
            $or: [{ memberIds: user._id }, { managerIds: user._id }, { captainIds: user._id }],
          },
    )
    .sort({ name: 1 });
  const visibleIds = [
    ...new Set([
      String(user._id),
      ...rows.flatMap((team) =>
        [...team.memberIds, ...team.captainIds, ...team.managerIds].map(String),
      ),
    ]),
  ];
  const people = await repository(UserModel)
    .find(
      {
        role: { $in: [...STAFF_ROLES] },
        ...(canManage && view === 'all' ? {} : { _id: { $in: visibleIds } }),
      },
      { withDeleted: true },
    )
    .select(
      'name title userLevel primaryTeamId hierarchyVersion role status mustChangePassword deletedAt',
    )
    .sort({ name: 1 });
  return {
    canManage,
    canViewAll,
    actorId: String(user._id),
    teams: rows.map(summary),
    people: people.map((person): TeamPerson => ({
      id: String(person._id),
      name: person.name,
      title: person.title ?? '',
      userLevel: person.userLevel ?? 'member',
      primaryTeamId: person.primaryTeamId ? String(person.primaryTeamId) : '',
      version: person.hierarchyVersion ?? 0,
      available: person.status === 'active' && !person.deletedAt && !person.mustChangePassword,
      workspaceRole:
        person.role === 'platform_admin' || person.role === 'tenant_admin' ? person.role : '',
    })),
  };
}

export async function saveTeam(input: TeamInputData) {
  const data = TeamInput.parse(input);
  await actor(true);
  const db = await connectToDatabase();
  try {
    return await db.connection.transaction(async (session) => {
      await actor(true, session);
      const repo = repository(TeamModel);
      const before = data.id ? await repo.findById(data.id, { session }) : null;
      if (data.id && (!before || before.revision !== data.revision))
        throw new Error('This team changed. Reload before saving.');
      if (!before && data.status === 'archived')
        throw new Error('Create a draft or active team first.');
      if (data.captainIds.some((id) => !data.memberIds.includes(id)))
        throw new Error('Every captain must also be selected as a team member.');
      if (data.primaryManagerId && !data.managerIds.includes(data.primaryManagerId))
        throw new Error('The primary manager must be one of the selected managers.');
      if (
        data.backupManagerId &&
        (!data.managerIds.includes(data.backupManagerId) ||
          data.backupManagerId === data.primaryManagerId)
      )
        throw new Error('Choose a different selected manager as backup.');
      if (
        data.status === 'active' &&
        (!data.memberIds.length ||
          !data.captainIds.length ||
          !data.managerIds.length ||
          !data.primaryManagerId)
      )
        throw new Error(
          'An active team needs members, a captain, a manager and a primary manager. Save as draft to finish later.',
        );
      if (
        data.status === 'active' &&
        data.endDate &&
        data.endDate < new Date().toISOString().slice(0, 10)
      )
        throw new Error('Choose a future end date or archive this team.');
      const selected = [...new Set([...data.memberIds, ...data.captainIds, ...data.managerIds])];
      const retained = before
        ? [...before.memberIds, ...before.captainIds, ...before.managerIds].map(String)
        : [];
      const found = await repository(UserModel)
        .find(
          { _id: { $in: selected }, role: { $in: [...STAFF_ROLES] } },
          { session, withDeleted: true },
        )
        .select('status mustChangePassword deletedAt');
      if (found.length !== selected.length) throw new Error('Choose staff from this workspace.');
      for (const person of found) {
        if (person.status === 'active' && !person.deletedAt && !person.mustChangePassword) continue;
        const id = String(person._id);
        if (
          !retained.includes(id) ||
          (data.status === 'active' &&
            (data.captainIds.includes(id) || data.managerIds.includes(id)))
        )
          throw new Error('Choose active staff for new assignments and active team leaders.');
      }
      if (data.status === 'archived' && selected.some((id) => !retained.includes(id)))
        throw new Error('Restore the team before adding assignments.');
      const payload = {
        name: data.name,
        nameKey: data.name.toLocaleLowerCase(),
        description: data.description,
        department: data.department,
        status: data.status,
        endDate: data.endDate,
        memberIds: data.memberIds.map((id) => new Types.ObjectId(id)),
        captainIds: data.captainIds.map((id) => new Types.ObjectId(id)),
        managerIds: data.managerIds.map((id) => new Types.ObjectId(id)),
        backupManagerId: data.backupManagerId ? new Types.ObjectId(data.backupManagerId) : null,
        primaryManagerId: data.primaryManagerId ? new Types.ObjectId(data.primaryManagerId) : null,
      };
      const after = before
        ? await repo.updateOne(
            { _id: before._id, revision: data.revision },
            { $set: payload, $inc: { revision: 1 } },
            { session },
          )
        : await repo.create(payload, { session });
      if (!after) throw new Error('This team changed. Reload before saving.');
      await recordAudit(
        {
          action: before ? 'team.updated' : 'team.created',
          entityType: 'Team',
          entityId: after._id,
          before: before ? summary(before) : null,
          after: summary(after),
        },
        session,
      );
      return String(after._id);
    });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000)
      throw new Error('A team with this name already exists.');
    throw error;
  }
}

/** Seniority and title change no access roles, grants or denials. */
export async function updateTeamProfile(input: {
  userId: string;
  version: number;
  userLevel: 'member' | 'senior';
  title: string;
  primaryTeamId?: string;
}) {
  const data = z
    .object({
      userId: objectId,
      version: z.number().int().nonnegative(),
      userLevel: z.enum(['member', 'senior']),
      title: z.string().trim().max(120),
      primaryTeamId: z.union([objectId, z.literal('')]).optional(),
    })
    .parse(input);
  await actor(true);
  const db = await connectToDatabase();
  await db.connection.transaction(async (session) => {
    await actor(true, session);
    const repo = repository(UserModel);
    const before = await repo.findOne(
      { _id: data.userId, role: { $in: [...STAFF_ROLES] } },
      { session },
    );
    if (!before || (before.hierarchyVersion ?? 0) !== data.version)
      throw new Error('This profile changed. Reload before saving.');
    if (
      data.primaryTeamId &&
      !(await repository(TeamModel).findOne(
        {
          _id: data.primaryTeamId,
          status: 'active',
          $or: [{ memberIds: before._id }, { captainIds: before._id }, { managerIds: before._id }],
        },
        { session },
      ))
    )
      throw new Error('Choose an active team assigned to this person.');
    const after = await repo.updateOne(
      {
        _id: before._id,
        $or: [
          { hierarchyVersion: data.version },
          ...(data.version === 0 ? [{ hierarchyVersion: { $exists: false } }] : []),
        ],
      },
      {
        $set: {
          userLevel: data.userLevel,
          title: data.title || null,
          ...(data.primaryTeamId !== undefined
            ? { primaryTeamId: data.primaryTeamId ? new Types.ObjectId(data.primaryTeamId) : null }
            : {}),
        },
        $inc: { hierarchyVersion: 1 },
      },
      { session },
    );
    if (!after) throw new Error('This profile changed. Reload before saving.');
    await recordAudit(
      {
        action: 'team.profile.updated',
        entityType: 'User',
        entityId: before._id,
        before: {
          userLevel: before.userLevel ?? 'member',
          title: before.title,
          primaryTeamId: before.primaryTeamId,
        },
        after: { userLevel: data.userLevel, title: data.title, primaryTeamId: data.primaryTeamId },
      },
      session,
    );
  });
}
