import { formatDate as appDate } from '@coex/shared/core/date-format';
import { Badge } from '@/components/ui';
import { leaveCoverLabel } from '@/modules/payroll/leave-cover-labels';
import { PayrollForm } from './action-form';
import { FIELDS, type Choice } from './fields';

export function LeaveRequestSummary({
  row,
  coverChoices,
  types,
}: {
  row: Record<string, unknown>;
  coverChoices: Choice[];
  types: Choice[];
}) {
  const pending = row.status === 'pending';
  const fields = FIELDS.leave
    .filter((field) => field.key !== 'employeeId')
    .map((field) => ({
      ...field,
      ...(field.key === 'coverUserId'
        ? { options: coverChoices }
        : field.key === 'typeCode'
          ? { options: types }
          : {}),
    }));
  return (
    <section
      id={`leave-${row.id}`}
      className="my-4 scroll-mt-24 rounded-lg border border-[var(--color-line)] p-4"
    >
      <div className="flex flex-wrap justify-between gap-2">
        <strong>
          {appDate(String(row.from))} → {appDate(String(row.to))}
        </strong>
        <Badge>{String(row.status)}</Badge>
      </div>
      <p className="mt-2 text-sm">
        Covering Person: {String(row.coverName ?? 'Not selected')} ·{' '}
        {leaveCoverLabel(row.coverStatus)}
      </p>
      {Boolean(row.coverResponseNote) && (
        <p className="mt-2 text-sm">Cover response: {String(row.coverResponseNote)}</p>
      )}
      {row.emergencyRequested === true && (
        <p className="mt-2 text-sm">
          Emergency cover exception requested{row.coverExceptionBy ? ' — recorded by HR' : ''}.
        </p>
      )}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-medium">Handover Notes</summary>
        <p className="mt-2 whitespace-pre-wrap break-words">
          {String(row.handoverNotes ?? 'No handover recorded.')}
        </p>
      </details>
      {pending && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-medium underline">
            Edit request or choose replacement cover
          </summary>
          <div className="mt-3">
            <PayrollForm
              intent="save"
              kind="leave"
              hidden={{ self: 'true' }}
              fields={fields}
              values={row}
              label="Update leave request"
            />
          </div>
        </details>
      )}
      {['pending', 'approved'].includes(String(row.status)) && (
        <div className="mt-3">
          <PayrollForm
            intent="cancelLeave"
            hidden={{ id: String(row.id), version: String(row.version), self: 'true' }}
            label="Cancel leave request"
          />
        </div>
      )}
    </section>
  );
}
