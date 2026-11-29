import Link from 'next/link';
import { projectTeamAssignments } from '@/modules/tasks/services/project-team.service';
import { ProjectTeamEditor } from './project-team-editor';
import { asUser, requirePermission } from '@/lib/session';
import { teamStructure } from '@/modules/core/services/team.service';
import { roleLabel } from '@/modules/core/role-labels';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import { TeamProfileEditor } from './team-editor';
import { CreateTeamDrawer, TeamList } from './team-list';

export const metadata = { title: 'Teams · Worktello' };
export default async function TeamsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; edit?: string; search?: string }>;
}) {
  const actor = await requirePermission('tenant.read');
  const query = await searchParams;
  const view =
    query.view === 'all' && actor.permissions.some((p) => p === 'user.read' || p === 'user.manage')
      ? 'all'
      : 'mine';
  const data = await asUser(actor, () => teamStructure(view));
  const projects =
    data.canManage &&
    view === 'all' &&
    actor.permissions.includes('task.read.all') &&
    ['platform_admin', 'tenant_admin'].includes(actor.role)
      ? await asUser(actor, projectTeamAssignments)
      : [];
  const editorPeople =
    data.canManage && view === 'mine'
      ? (await asUser(actor, () => teamStructure('all'))).people
      : data.people;
  const filtered = data.teams.filter((team) =>
    `${team.name} ${team.department}`.toLowerCase().includes((query.search ?? '').toLowerCase()),
  );
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        title="Teams"
        description="People, leadership and reporting contacts for your teams."
        action={
          data.canManage ? (
            <CreateTeamDrawer people={editorPeople} initiallyOpen={query.edit === 'new'} />
          ) : undefined
        }
      />
      <nav aria-label="Team scope" className="flex flex-wrap gap-3 text-sm">
        <Link
          href="/teams"
          aria-current={view === 'mine' ? 'page' : undefined}
          className={view === 'mine' ? 'font-semibold underline' : 'underline'}
        >
          My teams
        </Link>
        {data.canViewAll && (
          <Link
            href="/teams?view=all"
            aria-current={view === 'all' ? 'page' : undefined}
            className={view === 'all' ? 'font-semibold underline' : 'underline'}
          >
            All teams
          </Link>
        )}
      </nav>
      <form action="/teams" className="flex gap-3">
        <input type="hidden" name="view" value={view} />
        <input
          name="search"
          aria-label="Find a team"
          defaultValue={query.search}
          placeholder="Find a team or department"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3"
        />
        <button type="submit" className="rounded-lg border border-[var(--color-line)] px-4 text-sm">
          Search
        </button>
      </form>
      {!filtered.length ? (
        <EmptyState
          message={
            query.search
              ? 'No teams match your search.'
              : view === 'mine'
                ? 'You have no team assignments yet. Ask a workspace administrator to add you.'
                : 'No teams yet. Create a draft team and add its people.'
          }
        />
      ) : (
        <TeamList
          teams={filtered}
          people={editorPeople}
          actorId={data.actorId}
          canManage={data.canManage}
          initialEditId={query.edit !== 'new' ? query.edit : undefined}
        />
      )}
      {projects.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Project teams</h2>
          {projects.map((project) => (
            <ProjectTeamEditor
              key={`${project.id}-${project.revision}`}
              project={project}
              teams={data.teams}
            />
          ))}
        </section>
      )}
      {view === 'all' ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">
            {data.canManage && view === 'all'
              ? 'People & responsibilities'
              : 'People in your teams'}
          </h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.people
              .filter(
                (person) =>
                  person.available ||
                  data.teams.some((team) =>
                    [...team.memberIds, ...team.managerIds].includes(person.id),
                  ),
              )
              .map((person) => {
                const assignments = data.teams.filter(
                  (team) => team.status === 'active' && !team.expired,
                );
                const chips = [
                  person.userLevel === 'senior' ? 'Senior Team Member' : 'Team Member',
                  ...(person.workspaceRole ? [roleLabel(person.workspaceRole)] : []),
                  ...assignments.flatMap((team) =>
                    [
                      team.managerIds.includes(person.id) ? `Manager · ${team.name}` : '',
                      team.captainIds.includes(person.id) ? `Captain · ${team.name}` : '',
                      team.memberIds.includes(person.id) && !team.captainIds.includes(person.id)
                        ? `Member · ${team.name}`
                        : '',
                    ].filter(Boolean),
                  ),
                ];
                return (
                  <Card key={person.id}>
                    <div className="space-y-2 p-4">
                      <h3 className="font-semibold">
                        {person.name}
                        {!person.available && ' (unavailable)'}
                      </h3>
                      {person.title && (
                        <p className="text-sm text-[var(--color-ink-muted)]">{person.title}</p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        {chips.map((chip) => (
                          <span
                            key={chip}
                            className="rounded-full border border-[var(--color-line)] px-2 py-1 text-xs"
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                      {data.canManage && view === 'all' && person.available && (
                        <details>
                          <summary className="cursor-pointer pt-2 text-sm underline">
                            Edit level & job title
                          </summary>
                          <TeamProfileEditor
                            key={person.version}
                            person={person}
                            teams={data.teams.filter(
                              (team) =>
                                team.status === 'active' &&
                                !team.expired &&
                                [
                                  ...team.memberIds,
                                  ...team.managerIds,
                                  ...team.captainIds,
                                ].includes(person.id),
                            )}
                          />
                        </details>
                      )}
                    </div>
                  </Card>
                );
              })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
