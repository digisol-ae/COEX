import { formatDate as appDate } from '@coex/shared/core/date-format';
import type { LeaveCoverAssignment } from '@/modules/payroll/services/payroll.service';
import { leaveCoverLabel } from '@/modules/payroll/leave-cover-labels';
import { CardSection, Notice } from '@/components/ui';
import { PayrollForm } from '../payroll/action-form';
export function CoverRequestList({ requests }: { requests: LeaveCoverAssignment[] }) {
  return (
    <div>
      {' '}
      {requests.map((request) => (
        <article
          key={request.id}
          className="border-b border-[var(--color-line)] py-4 last:border-0"
        >
          <CardSection title={request.employeeName}>
            <p className="font-medium">
              {appDate(request.from)} → {appDate(request.to)}
            </p>
            <p className="mt-1 text-sm">
              Leave: {request.leaveStatus} · {leaveCoverLabel(request.coverStatus)}
            </p>
            <h3 className="mt-4 text-sm font-semibold">Handover Notes</h3>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">{request.handoverNotes}</p>
            {request.overlappingCommitments > 0 && (
              <Notice tone="warn">
                You have {request.overlappingCommitments} other accepted cover commitment(s) during
                these dates. Check your workload before accepting.
              </Notice>
            )}
            {request.canRespond && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <PayrollForm
                  intent="respondCover"
                  hidden={{
                    id: request.id,
                    version: String(request.version),
                    decision: 'accept',
                  }}
                  label="Accept cover"
                />
                <PayrollForm
                  intent="respondCover"
                  hidden={{
                    id: request.id,
                    version: String(request.version),
                    decision: 'decline',
                  }}
                  label="Decline cover"
                  fields={[
                    {
                      key: 'note',
                      label: 'Message to the requester (optional)',
                      type: 'textarea',
                    },
                  ]}
                />
              </div>
            )}
            {request.responseNote && (
              <p className="mt-3 text-sm">Your response: {request.responseNote}</p>
            )}
            <p className="mt-4 text-xs text-[var(--color-ink-muted)]">
              Accepting cover does not approve leave or grant access to private records. Ask the
              work owner for any access you need. If availability changes after acceptance, contact
              HR.
            </p>
          </CardSection>
        </article>
      ))}
    </div>
  );
}
