'use client';
import { formatDate as appDate } from '@coex/shared/core/date-format';

import { useState } from 'react';
import { Button } from '@/components/ui';
import { Avatar } from '@/components/ui/avatar';
import { SettingsDrawer } from '@/components/ui/settings-drawer';
import { useToast } from '@/components/ui/toast';
import type { TeamPerson, TeamSummary } from '@/modules/core/services/team.service';
import { TeamEditor } from './team-editor';

export function CreateTeamDrawer({
  people,
  initiallyOpen = false,
}: {
  people: TeamPerson[];
  initiallyOpen?: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const { showToast } = useToast();
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} aria-haspopup="dialog">
        Create team
      </Button>
      {open ? (
        <SettingsDrawer title="Create team" open onClose={() => setOpen(false)}>
          <TeamEditor
            people={people}
            onSaved={() => {
              setOpen(false);
              showToast('Team created.');
            }}
          />
        </SettingsDrawer>
      ) : null}
    </>
  );
}

function myRoles(team: TeamSummary, actorId: string) {
  return [
    team.managerIds.includes(actorId) ? 'Manager' : '',
    team.captainIds.includes(actorId) ? 'Captain / Team Leader' : '',
    team.memberIds.includes(actorId) && !team.captainIds.includes(actorId) ? 'Member' : '',
  ].filter(Boolean);
}

export function TeamList({
  teams,
  people,
  actorId,
  canManage,
  initialEditId,
}: {
  teams: TeamSummary[];
  people: TeamPerson[];
  actorId: string;
  canManage: boolean;
  initialEditId?: string;
}) {
  const [selectedId, setSelectedId] = useState(initialEditId ?? '');
  const [editing, setEditing] = useState(Boolean(initialEditId && canManage));
  const selected = teams.find((team) => team.id === selectedId);
  const { showToast } = useToast();
  const names = new Map(people.map((person) => [person.id, person]));
  function peopleList(ids: string[]) {
    if (!ids.length) return <p className="text-sm text-[var(--color-ink-muted)]">Not assigned</p>;
    return (
      <ul className="divide-y divide-[var(--color-line)]">
        {ids.map((id) => {
          const person = names.get(id);
          return (
            <li key={id} className="flex items-center gap-3 py-2">
              <Avatar name={person?.name ?? 'Former member'} size="small" />
              <span className="text-sm">
                {person?.name ?? 'Former team member'}
                {person && !person.available ? (
                  <span className="ml-2 text-xs text-[var(--color-ink-muted)]">Unavailable</span>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <>
      <div className="overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)]">
        <div
          aria-hidden="true"
          className="hidden grid-cols-[minmax(0,2fr)_90px_minmax(0,1.4fr)_100px_20px] gap-4 border-b border-[var(--color-line)] bg-[var(--color-surface-muted)] px-5 py-3 text-xs font-medium text-[var(--color-ink-muted)] md:grid"
        >
          <span>Team</span>
          <span>Members</span>
          <span>My role</span>
          <span>Status</span>
          <span />
        </div>
        <ul className="divide-y divide-[var(--color-line)]">
          {teams.map((team) => (
            <li key={team.id}>
              <button
                type="button"
                aria-haspopup="dialog"
                aria-label={`View ${team.name}`}
                onClick={() => {
                  setSelectedId(team.id);
                  setEditing(false);
                }}
                className="flex w-full flex-wrap items-center gap-3 px-5 py-4 text-left hover:bg-[var(--color-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[var(--color-person-1)] md:grid md:grid-cols-[minmax(0,2fr)_90px_minmax(0,1.4fr)_100px_20px] md:gap-4"
              >
                <span className="min-w-0 basis-full md:basis-auto">
                  <span className="block font-semibold">{team.name}</span>
                  {team.department ? (
                    <span className="mt-1 block text-xs text-[var(--color-ink-muted)]">
                      {team.department}
                    </span>
                  ) : null}
                </span>
                <span className="text-sm text-[var(--color-ink-muted)]">
                  {team.memberIds.length}
                  <span className="md:hidden"> members</span>
                </span>
                <span className="flex flex-wrap gap-1">
                  {myRoles(team, actorId).length ? (
                    myRoles(team, actorId).map((role) => (
                      <span
                        key={role}
                        className="rounded-md bg-[var(--color-surface-muted)] px-2 py-1 text-xs"
                      >
                        {role}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-[var(--color-ink-muted)]">—</span>
                  )}
                </span>
                <span className="text-xs capitalize text-[var(--color-ink-muted)]">
                  {team.expired ? 'Ended' : team.status}
                </span>
                <span aria-hidden="true" className="ml-auto text-[var(--color-ink-muted)]">
                  ›
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {selected ? (
        <SettingsDrawer
          title={editing ? `Edit ${selected.name}` : selected.name}
          open
          onClose={() => {
            setSelectedId('');
            setEditing(false);
          }}
        >
          {editing && canManage ? (
            <div className="space-y-4">
              <button
                type="button"
                className="text-sm underline underline-offset-4"
                onClick={() => setEditing(false)}
              >
                ← Team details
              </button>
              <TeamEditor
                key={`${selected.id}-${selected.revision}`}
                team={selected}
                people={people}
                onSaved={() => {
                  setEditing(false);
                  showToast('Team saved.');
                }}
              />
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm capitalize text-[var(--color-ink-muted)]">
                  {selected.expired ? 'Ended' : selected.status}
                  {selected.department ? ` · ${selected.department}` : ''}
                </p>
                {canManage ? (
                  <Button variant="secondary" onClick={() => setEditing(true)}>
                    Edit Team
                  </Button>
                ) : null}
              </div>
              {selected.description ? (
                <p className="text-sm whitespace-pre-wrap">{selected.description}</p>
              ) : null}
              {selected.endDate ? (
                <p className="text-sm text-[var(--color-ink-muted)]">
                  End date: {appDate(selected.endDate)}
                </p>
              ) : null}
              <section>
                <h3 className="mb-2 font-semibold">Managers</h3>
                {peopleList(selected.managerIds)}
              </section>
              <div className="grid gap-4 sm:grid-cols-2">
                <section>
                  <h3 className="mb-2 text-sm font-semibold">Primary manager</h3>
                  {peopleList(selected.primaryManagerId ? [selected.primaryManagerId] : [])}
                </section>
                <section>
                  <h3 className="mb-2 text-sm font-semibold">Backup manager</h3>
                  {peopleList(selected.backupManagerId ? [selected.backupManagerId] : [])}
                </section>
              </div>
              <section>
                <h3 className="mb-2 font-semibold">Captains / Team Leaders</h3>
                {peopleList(selected.captainIds)}
              </section>
              <section>
                <h3 className="mb-2 font-semibold">Members ({selected.memberIds.length})</h3>
                {peopleList(selected.memberIds)}
              </section>
              {selected.status === 'draft' ? (
                <p className="rounded-lg bg-[var(--color-surface-muted)] p-3 text-xs text-[var(--color-ink-muted)]">
                  Draft: add members, a captain and a primary manager before activating.
                </p>
              ) : null}
            </div>
          )}
        </SettingsDrawer>
      ) : null}
    </>
  );
}
