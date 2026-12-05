'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { Button, Field, Input, Notice, Select } from '@/components/ui';
import type { TeamPerson, TeamSummary } from '@/modules/core/services/team.service';
import { saveTeamAction, updateTeamProfileAction, type TeamFormState } from './actions';

export function TeamEditor({
  team,
  people,
  onSaved,
}: {
  team?: TeamSummary;
  people: TeamPerson[];
  onSaved?: () => void;
}) {
  const [state, action, pending] = useActionState(
    async (previous: TeamFormState, form: FormData) => {
      const result = await saveTeamAction(previous, form);
      if (result.message) onSaved?.();
      return result;
    },
    {} as TeamFormState,
  );
  const [members, setMembers] = useState(team?.memberIds ?? []);
  const [captains, setCaptains] = useState(team?.captainIds ?? []);
  const [managers, setManagers] = useState(team?.managerIds ?? []);
  const [primary, setPrimary] = useState(team?.primaryManagerId ?? '');
  const [backup, setBackup] = useState(team?.backupManagerId ?? '');
  const [search, setSearch] = useState('');
  const [fields, setFields] = useState({
    name: team?.name ?? '',
    department: team?.department ?? '',
    description: team?.description ?? '',
    status: team?.status ?? 'draft',
    endDate: team?.endDate ?? '',
  });
  function toggle(list: string[], id: string, checked: boolean) {
    return checked ? [...new Set([...list, id])] : list.filter((value) => value !== id);
  }
  const selected = new Set([...members, ...captains, ...managers]);
  const oldSelected = new Set([
    ...(team?.memberIds ?? []),
    ...(team?.captainIds ?? []),
    ...(team?.managerIds ?? []),
  ]);
  if (!team && state.message)
    return (
      <div className="space-y-3">
        <Notice tone="ok">{state.message}</Notice>
        <Link href="/teams?view=all" className="text-sm underline">
          View teams
        </Link>
      </div>
    );
  return (
    <form action={action} onReset={(event) => event.preventDefault()} className="space-y-4">
      {team && (
        <>
          <input type="hidden" name="id" value={team.id} />
          <input type="hidden" name="revision" value={team.revision} />
        </>
      )}
      {members.map((id) => (
        <input key={`member-${id}`} type="hidden" name="memberIds" value={id} />
      ))}
      {captains.map((id) => (
        <input key={`captain-${id}`} type="hidden" name="captainIds" value={id} />
      ))}
      {managers.map((id) => (
        <input key={`manager-${id}`} type="hidden" name="managerIds" value={id} />
      ))}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Team name">
          <Input
            name="name"
            value={fields.name}
            onChange={(event) => setFields({ ...fields, name: event.target.value })}
            required
            minLength={2}
            maxLength={100}
          />
        </Field>
        <Field label="Department" hint="Optional grouping">
          <Input
            name="department"
            value={fields.department}
            onChange={(event) => setFields({ ...fields, department: event.target.value })}
            maxLength={100}
          />
        </Field>
      </div>
      <Field label="Purpose">
        <Input
          name="description"
          value={fields.description}
          onChange={(event) => setFields({ ...fields, description: event.target.value })}
          maxLength={1000}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Team status">
          <Select
            name="status"
            value={fields.status}
            onChange={(event) =>
              setFields({ ...fields, status: event.target.value as typeof fields.status })
            }
          >
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            {team && <option value="archived">Archived</option>}
          </Select>
        </Field>
        <Field label="End date" hint="Optional for a temporary team">
          <Input
            type="date"
            name="endDate"
            value={fields.endDate}
            onChange={(event) => setFields({ ...fields, endDate: event.target.value })}
          />
        </Field>
      </div>
      <p className="text-sm text-[var(--color-ink-muted)]">
        Choose members and their responsibilities. Captains are also members. Managers can oversee a
        team without joining its daily work.
      </p>
      <Field label="Find people">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name"
        />
      </Field>
      <div className="max-h-80 overflow-auto rounded-lg border border-[var(--color-line)]">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              <th className="p-3">Person</th>
              <th className="p-3">Member</th>
              <th className="p-3">Captain / Team Leader</th>
              <th className="p-3">Manager</th>
            </tr>
          </thead>
          <tbody>
            {people
              .filter(
                (person) =>
                  (person.available || oldSelected.has(person.id)) &&
                  person.name.toLowerCase().includes(search.toLowerCase()),
              )
              .map((person) => (
                <tr key={person.id} className="border-t border-[var(--color-line)]">
                  <th scope="row" className="p-3 font-normal">
                    {person.name}
                    {!person.available && (
                      <span className="block text-xs text-[var(--color-ink-muted)]">
                        Unavailable for new assignments
                      </span>
                    )}
                  </th>
                  <td className="p-3">
                    <input
                      type="checkbox"
                      aria-label={`${person.name}: Member`}
                      checked={members.includes(person.id)}
                      disabled={pending || (!person.available && !members.includes(person.id))}
                      onChange={(event) => {
                        setMembers(toggle(members, person.id, event.target.checked));
                        if (!event.target.checked) setCaptains(toggle(captains, person.id, false));
                      }}
                    />
                  </td>
                  <td className="p-3">
                    <input
                      type="checkbox"
                      aria-label={`${person.name}: Captain`}
                      checked={captains.includes(person.id)}
                      disabled={pending || (!person.available && !captains.includes(person.id))}
                      onChange={(event) => {
                        setCaptains(toggle(captains, person.id, event.target.checked));
                        if (event.target.checked) setMembers(toggle(members, person.id, true));
                      }}
                    />
                  </td>
                  <td className="p-3">
                    <input
                      type="checkbox"
                      aria-label={`${person.name}: Manager`}
                      checked={managers.includes(person.id)}
                      disabled={pending || (!person.available && !managers.includes(person.id))}
                      onChange={(event) => {
                        setManagers(toggle(managers, person.id, event.target.checked));
                        if (!event.target.checked && primary === person.id) setPrimary('');
                        if (!event.target.checked && backup === person.id) setBackup('');
                      }}
                    />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <Field label="Primary manager" hint="Main reporting contact and primary task reviewer.">
        <Select
          searchable
          name="primaryManagerId"
          value={primary}
          onChange={(event) => setPrimary(event.target.value)}
        >
          <option value="">Choose a manager</option>
          {people
            .filter((person) => managers.includes(person.id))
            .map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
        </Select>
      </Field>
      <Field
        label="Backup manager"
        hint="Used for task reviews when the primary cannot act or is the requester."
      >
        <Select
          searchable
          name="backupManagerId"
          value={backup}
          onChange={(event) => setBackup(event.target.value)}
        >
          <option value="">No backup configured</option>
          {people
            .filter((person) => managers.includes(person.id) && person.id !== primary)
            .map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
        </Select>
      </Field>
      <div className="space-y-1 text-sm" aria-label="Assignment preview">
        <p>
          {members.length} members · {captains.length} captains · {managers.length} managers
        </p>
        <p className="mt-1 text-[var(--color-ink-muted)]">
          {[...selected].filter((id) => !oldSelected.has(id)).length} people added ·{' '}
          {[...oldSelected].filter((id) => !selected.has(id)).length} people removed. Project and
          payroll access is managed separately.
        </p>
      </div>
      {state.error && <Notice tone="alert">{state.error}</Notice>}
      {state.message && <Notice tone="ok">{state.message}</Notice>}
      <Button type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Save team'}
      </Button>
    </form>
  );
}

export function TeamProfileEditor({
  person,
  teams = [],
}: {
  person: TeamPerson;
  teams?: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(updateTeamProfileAction, {} as TeamFormState);
  const [title, setTitle] = useState(person.title);
  const [level, setLevel] = useState(person.userLevel);
  return (
    <form action={action} onReset={(event) => event.preventDefault()} className="mt-3 space-y-3">
      <input type="hidden" name="userId" value={person.id} />
      <input type="hidden" name="version" value={person.version} />
      <Field label="User level">
        <Select
          name="userLevel"
          value={level}
          onChange={(event) => setLevel(event.target.value as typeof level)}
        >
          <option value="member">Team Member</option>
          <option value="senior">Senior Team Member</option>
        </Select>
      </Field>
      <Field label="Primary reporting team" hint="Used for leave and financial request routing.">
        <Select searchable name="primaryTeamId" defaultValue={person.primaryTeamId ?? ''}>
          <option value="">Not assigned</option>
          {teams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Job title">
        <Input
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
        />
      </Field>
      <p className="text-xs text-[var(--color-ink-muted)]">
        Seniority and job title do not change access permissions.
      </p>
      {state.error && <Notice tone="alert">{state.error}</Notice>}
      {state.message && <Notice tone="ok">{state.message}</Notice>}
      <Button type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Save profile'}
      </Button>
    </form>
  );
}
