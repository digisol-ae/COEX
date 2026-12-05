'use client';
import { useActionState } from 'react';
import { Button, Field, Notice, Select } from '@/components/ui';
import { savePolicyAction } from './actions';
type Policy = {
  kind: string;
  teamId: string;
  primaryUserId: string;
  backupUserId: string;
  enabled: boolean;
  revision: number;
};
export function PolicyEditor({
  policy,
  people,
  teams,
}: {
  policy?: Policy;
  people: { id: string; name: string }[];
  teams: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(
    savePolicyAction,
    {} as { error?: string; message?: string },
  );
  return (
    <form action={action} onReset={(event) => event.preventDefault()} className="space-y-3">
      {policy && <input type="hidden" name="revision" value={policy.revision} />}
      <Field label="Request type">
        <Select name="kind" defaultValue={policy?.kind ?? 'leave'}>
          {[
            ['leave', 'Leave'],
            ['loan', 'Loans & advances'],
            ['reimbursement', 'Reimbursements'],
            ['payroll_run', 'Payroll runs'],
          ].map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label="Scope"
        hint="Payroll runs use workspace scope. Team policies override the workspace policy for the employee’s primary reporting team."
      >
        <Select searchable name="teamId" defaultValue={policy?.teamId ?? ''}>
          <option value="">Workspace default</option>
          {teams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Primary approver">
        <Select searchable name="primaryUserId" required defaultValue={policy?.primaryUserId ?? ''}>
          <option value="">Choose a person</option>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Backup approver">
        <Select searchable name="backupUserId" defaultValue={policy?.backupUserId ?? ''}>
          <option value="">No backup</option>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </Select>
      </Field>
      <label className="flex gap-2 text-sm">
        <input type="checkbox" name="enabled" defaultChecked={policy?.enabled ?? true} />
        Policy enabled
      </label>
      <p className="text-xs text-[var(--color-ink-muted)]">
        Only eligible, independent approvers can act. Financial permissions and required approval
        counts remain in force. Selecting a person authorizes decisions on matching requests; it
        does not grant a salary-access role. Financial requests still require HR capability, and
        payroll runs require named payroll approvers.
      </p>
      {state.error && <Notice tone="alert">{state.error}</Notice>}
      {state.message && <Notice tone="ok">{state.message}</Notice>}
      <Button type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Save policy'}
      </Button>
    </form>
  );
}
