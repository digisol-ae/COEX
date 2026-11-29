import Link from 'next/link';
import { asUser, requirePermission } from '@/lib/session';
import { listTeamDirectory } from '@/modules/core/services/staff.service';
import { MemberList } from './member-list';
import { officeDate } from '@coex/shared/tasks/office-day';
import { EmptyState, PageHeader } from '@/components/ui';

export const metadata = { title: 'Team Directory · Worktello' };

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const actor = await requirePermission('user.read');
  const { search = '' } = await searchParams;
  const query = search.trim().toLocaleLowerCase();
  const members = (await asUser(actor, listTeamDirectory)).filter((member) =>
    `${member.name} ${member.title ?? ''} ${member.email}`.toLocaleLowerCase().includes(query),
  );
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        title="Team Directory"
        description="Find your colleagues and open their profile, projects and workload."
        action={
          actor.permissions.includes('user.manage') ? (
            <Link
              prefetch={false}
              href="/teams?view=all"
              className="rounded-lg border border-[var(--color-line)] px-4 py-2 text-sm font-medium"
            >
              Manage teams
            </Link>
          ) : undefined
        }
      />
      <form className="flex flex-wrap items-end gap-3" action="/team">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm" htmlFor="team-search">
          Find a team member
          <input
            id="team-search"
            name="search"
            defaultValue={search}
            placeholder="Search by name, job title or email"
            className="min-h-11 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 text-[var(--color-ink)]"
          />
        </label>
        <button
          className="min-h-11 rounded-lg border border-[var(--color-line)] px-4 text-sm font-medium"
          type="submit"
        >
          Search
        </button>
        {search && (
          <Link href="/team" className="px-3 py-3 text-sm underline">
            Clear search
          </Link>
        )}
      </form>
      <p className="text-sm text-[var(--color-ink-muted)]">
        {members.length} team member{members.length === 1 ? '' : 's'}
        {query ? ' found' : ''}
      </p>
      {members.length === 0 ? (
        <EmptyState
          message={
            query
              ? 'No team members match your search. Try another name, job title or email.'
              : 'No active team members yet.'
          }
        />
      ) : (
        <MemberList members={members} currentMonth={officeDate().slice(0, 7)} />
      )}
    </div>
  );
}
