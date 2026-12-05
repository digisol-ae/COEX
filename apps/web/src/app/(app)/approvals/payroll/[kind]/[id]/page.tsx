import { formatDate as appDate } from '@coex/shared/core/date-format';
import { notFound } from 'next/navigation';
import { asUser, requirePermission } from '@/lib/session';
import { routedRequestDetails } from '@/modules/payroll/services/approval-policy.service';
import { Card, PageHeader } from '@/components/ui';
import { PayrollForm } from '@/app/(app)/payroll/action-form';
export default async function PayrollRequestApproval({
  params,
}: {
  params: Promise<{ kind: string; id: string }>;
}) {
  const { kind, id } = await params;
  if (!['leave', 'loan', 'reimbursement'].includes(kind)) notFound();
  const actor = await requirePermission('payroll.read.own');
  const detail = await asUser(actor, () =>
    routedRequestDetails(kind as 'leave' | 'loan' | 'reimbursement', id),
  );
  if (!detail) notFound();
  const pending = ['pending', 'requested', 'submitted'].includes(detail.status);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader
        title={`${kind === 'leave' ? 'Leave' : kind === 'loan' ? 'Loan / advance' : 'Reimbursement'} request`}
        description={`${detail.employeeName} · ${detail.status}`}
      />
      <Card>
        <div className="space-y-3 p-5">
          <p>
            {kind === 'leave'
              ? `${appDate(detail.from)} → ${appDate(detail.to)}`
              : `Amount: ${detail.amount}`}
          </p>
          <p>Approval routing: {detail.routing?.route ?? 'Existing HR policy'}</p>
          {kind === 'leave' && (
            <>
              <p>
                Cover: {detail.coverName || 'Unassigned'} · {detail.coverStatus}
              </p>
              <p>Handover: {detail.handoverNotes}</p>
            </>
          )}
          {pending && detail.canRefresh && (
            <PayrollForm
              intent="refreshApprovalRouting"
              hidden={{ recordKind: kind, id, version: String(detail.version) }}
              label="Refresh approval routing"
            />
          )}
          {pending && detail.canDecide && (
            <>
              <PayrollForm
                intent="decide"
                hidden={{ recordKind: kind, id, version: String(detail.version), approve: 'yes' }}
                label="Approve request"
                fields={[
                  ...(kind === 'reimbursement'
                    ? [
                        {
                          key: 'payPeriod',
                          label: 'Payroll month',
                          type: 'month' as const,
                          required: true,
                        },
                      ]
                    : []),
                  ...(detail.emergencyRequested
                    ? [
                        {
                          key: 'coverExceptionReason',
                          label: 'Emergency cover exception reason',
                          type: 'textarea' as const,
                        },
                      ]
                    : []),
                ]}
              />
              <PayrollForm
                intent="decide"
                hidden={{ recordKind: kind, id, version: String(detail.version), approve: 'no' }}
                label="Reject request"
              />
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
