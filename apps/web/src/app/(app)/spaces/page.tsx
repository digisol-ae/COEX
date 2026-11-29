import { projectTeamChoices } from '@/modules/tasks/services/project-team.service';
import { ledProjectIds } from '@/modules/tasks/services/team-scope.service';
import { parallel } from '@/lib/parallel';
import { asUser, requirePermission } from '@/lib/session';
import { listArchivedSpaces, listSpaces } from '@/modules/tasks/services/space.service';
import { listFolders } from '@/modules/tasks/services/folder.service';
import { listOrganisationChoices } from '@/modules/crm/services/organisation.service';
import { Card, PageHeader } from '@/components/ui';
import { NewSpacePanel } from './panels';
import { SpacesTable } from './spaces-table';
import { ArchivedSpaces } from './archived-spaces';
import { listStaffUsers } from '@/modules/core/services/staff.service';

export const metadata = { title: 'Projects · Worktello' };

/**
 * Four levels: space, folder, task, subtask.
 *
 * A folder is the only place visibility is decided. Name members on one and it becomes private to
 * exactly those people; leave it empty and everyone who can open the space can see it.
 */
export default async function SpacesPage({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string }>;
}) {
  const actor = await requirePermission('task.read.own');
  const justArchived = (await searchParams).archived === '1';

  const {
    spaces: allSpaces,
    archived: allArchived,
    folders,
    customers,
    users,
  } = await asUser(actor, () =>
    parallel({
      spaces: listSpaces(),
      archived: listArchivedSpaces(),
      folders: listFolders(),
      customers: listOrganisationChoices(),
      users: listStaffUsers(),
    }),
  );

  const allowedProjects = actor.permissions.includes('task.read.all')
    ? null
    : new Set((await asUser(actor, ledProjectIds)).map(String));
  const spaces = allSpaces.filter((project) => !allowedProjects || allowedProjects.has(project.id));
  const archived = allArchived.filter(
    (project) => !allowedProjects || allowedProjects.has(project.id),
  );
  const customerNames = Object.fromEntries(
    customers.map((customer) => [customer.id, customer.name]),
  );
  const userNames = Object.fromEntries(users.map((user) => [user.id, user.name]));
  const canManage =
    actor.permissions.includes('task.manage') && actor.permissions.includes('task.read.all');

  const canAssignTeams =
    canManage &&
    ['platform_admin', 'tenant_admin'].includes(actor.role) &&
    actor.permissions.includes('user.manage');
  const teamChoices = canAssignTeams ? await asUser(actor, () => projectTeamChoices()) : undefined;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Projects"
        description="A project is a body of work with an owner. Inside it are folders, then tasks, then subtasks."
        action={
          canManage ? (
            <NewSpacePanel
              teams={teamChoices}
              customers={customers.map((customer) => ({ id: customer.id, name: customer.name }))}
              users={users.map((user) => ({ id: user.id, name: user.name }))}
            />
          ) : undefined
        }
      />

      <Card>
        <SpacesTable
          teams={teamChoices}
          users={users.map((user) => ({ id: user.id, name: user.name }))}
          customers={customers.map((customer) => ({ id: customer.id, name: customer.name }))}
          spaces={spaces.map((space) => ({
            id: space.id,
            name: space.name,
            description: space.description,
            organisationId: space.organisationId,
            dueDate: space.dueDate ? space.dueDate.toISOString() : null,
            openTaskCount: space.openTaskCount,
            totalTaskCount: space.totalTaskCount,
            progressPercent: space.progressPercent,
            memberIds: space.memberIds,
            teamScoped: space.teamScoped,
            teamIds: space.teamIds,
            revision: space.teamScopeRevision,
            statuses: space.statuses,
          }))}
          folders={folders.map((folder) => ({
            id: folder.id,
            spaceId: folder.spaceId,
            name: folder.name,
            isPrivate: folder.isPrivate,
          }))}
          customerNames={customerNames}
          userNames={userNames}
          canManage={canManage}
        />
      </Card>

      <ArchivedSpaces
        spaces={archived.map((space) => ({
          id: space.id,
          name: space.name,
          archivedAt: space.archivedAt.toISOString(),
          taskCount: space.taskCount,
        }))}
        canManage={canManage}
        justArchived={justArchived}
      />
    </div>
  );
}
