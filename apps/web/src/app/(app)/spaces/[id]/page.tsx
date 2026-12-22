import { CollapsibleDetails } from '@/components/ui/collapsible-details';
import { ledProjectIds } from '@/modules/tasks/services/team-scope.service';
import { listArchivedFolders } from '@/modules/tasks/services/folder-archive.service';
import { ArchivedFolders } from '../archived-folders';
import { parallel } from '@/lib/parallel';
import { notFound } from 'next/navigation';
import { asUser, requirePermission } from '@/lib/session';
import { getSpace, progressPercent } from '@/modules/tasks/services/space.service';
import { listFolders } from '@/modules/tasks/services/folder.service';
import { listTasks } from '@/modules/tasks/services/task.service';
import { getRunningTimer } from '@/modules/time/services/time.service';
import { Progress } from '@/components/ui/progress';
import { Monogram } from '@/components/ui/monogram';
import { Avatar } from '@/components/ui/avatar';
import { listStaffUsers } from '@/modules/core/services/staff.service';
import { listOrganisationChoices } from '@/modules/crm/services/organisation.service';
import { PageHeader } from '@/components/ui';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { Board } from './board';
import { SpaceSettings } from './space-settings';
import { projectTeamChoices } from '@/modules/tasks/services/project-team.service';

export default async function SpacePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string; folder?: string }>;
}) {
  const actor = await requirePermission('task.read.own');
  const { id } = await params;
  const { view, folder } = await searchParams;

  if (
    !actor.permissions.includes('task.read.all') &&
    !(await asUser(actor, ledProjectIds)).some((projectId) => String(projectId) === id)
  )
    notFound();
  const space = await asUser(actor, () => getSpace(id));
  if (!space) notFound();
  const canAssignTeams =
    !space.isPersonal &&
    ['platform_admin', 'tenant_admin'].includes(actor.role) &&
    actor.permissions.includes('user.manage') &&
    actor.permissions.includes('task.read.all');
  const teamChoices = canAssignTeams ? await asUser(actor, () => projectTeamChoices(id)) : [];

  const { tasks, users, folders, customers, runningTimer, archivedFolders } = await asUser(
    actor,
    () =>
      parallel({
        tasks: listTasks({ spaceId: id, includeClosed: true }),
        users: listStaffUsers(),
        folders: listFolders(id),
        archivedFolders: listArchivedFolders(id),
        customers: listOrganisationChoices(),
        runningTimer: getRunningTimer(),
      }),
  );

  const columns = [...space.statuses]
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((status) => ({ name: status.name, isClosed: status.isClosed ?? false }));

  return (
    <div className="mx-auto max-w-7xl">
      <Breadcrumb
        trail={[
          { label: 'Projects', href: '/tasks' },
          { label: 'Projects', href: '/spaces' },
          { label: space.name },
        ]}
      />

      <div className="mt-2">
        <PageHeader
          descriptionInline
          icon={<Monogram name={space.name} />}
          title={space.name}
          titleExtra={
            <span className="flex items-center gap-2">
              {space.memberIds.map((memberId) => (
                <Avatar
                  key={String(memberId)}
                  name={users.find((user) => user.id === String(memberId))?.name ?? 'Unknown'}
                  size="small"
                />
              ))}
              {actor.permissions.includes('task.manage') &&
              actor.permissions.includes('task.read.all') ? (
                <SpaceSettings
                  teamAssignment={
                    canAssignTeams
                      ? {
                          id,
                          name: space.name,
                          teamIds: space.teamIds.map(String),
                          revision: space.teamScopeRevision ?? 0,
                          private: space.memberIds.length > 0,
                        }
                      : undefined
                  }
                  teams={teamChoices}
                  space={{
                    id,
                    name: space.name,
                    description: space.description ?? null,
                    dueDate: space.dueDate?.toISOString() ?? null,
                    memberIds: space.memberIds.map(String),
                    teamScoped: Boolean(space.teamIds?.length),
                    statuses: space.statuses.map((status) => ({
                      name: status.name,
                      isClosed: status.isClosed,
                    })),
                    organisationId: space.organisationId ? String(space.organisationId) : null,
                  }}
                  users={users.map((user) => ({ id: user.id, name: user.name }))}
                  customers={customers.map((customer) => ({
                    id: customer.id,
                    name: customer.name,
                  }))}
                />
              ) : null}
            </span>
          }
          description={
            space.description ? (
              <CollapsibleDetails title="Project description">
                {space.description}
              </CollapsibleDetails>
            ) : undefined
          }
          action={
            <div className="w-48">
              <Progress
                percent={progressPercent(
                  tasks.map((task) => ({
                    isClosed: task.isClosed,
                    estimateMinutes: task.estimateMinutes,
                  })),
                )}
                label={`${space.name} progress`}
              />
              <p className="mt-1 text-right text-xs text-[var(--color-ink-subtle)]">
                {tasks.filter((task) => task.isClosed).length} of {tasks.length} tasks done
              </p>
            </div>
          }
        />
      </div>

      <Board
        referenceNow={new Date().toISOString()}
        spaceId={id}
        columns={columns}
        folders={folders.map((row) => ({
          id: row.id,
          name: row.name,
          description: row.description,
          isPrivate: row.isPrivate,
          memberIds: row.memberIds,
          memberNames: row.memberNames,
        }))}
        activeFolderId={folder ?? null}
        tasks={tasks}
        users={users.map((user) => ({ id: user.id, name: user.name }))}
        spaceMemberIds={space.memberIds.map(String)}
        canManage={actor.permissions.includes('task.manage')}
        initialView={view === 'list' ? 'list' : view === 'gantt' ? 'gantt' : 'board'}
        runningTaskId={runningTimer?.kind === 'task' ? runningTimer.itemId : null}
      />
      {actor.permissions.includes('task.manage') && <ArchivedFolders folders={archivedFolders} />}
    </div>
  );
}
