import { formatDateValue as appDateValue } from '@coex/shared/core/date-format';
import { moduleAvailable } from '@/modules/core/services/module-access.service';
import { ApprovalCard } from '../approvals/approval-card';
import Link from 'next/link';
import { asUser, requireStaffUser } from '@/lib/session';
import {
  mySubmittedSigningRequests,
  myTaskReviewRequests,
} from '@/modules/core/services/request-center.service';
import { leaveCoverLabel } from '@/modules/payroll/leave-cover-labels';
import { listPayroll } from '@/modules/payroll/services/payroll.service';
import { Badge, Card, CardSection } from '@/components/ui';

export default async function SubmittedRequests() {
  const actor = await requireStaffUser();
  const enabled = await asUser(actor, async () => ({
    tasks: await moduleAvailable('tasks'),
    crm: await moduleAvailable('crm'),
    payroll: await moduleAvailable('payroll'),
  }));
  const seesPayroll = enabled.payroll && actor.permissions.includes('payroll.read.own');
  const [contracts, tasks, payroll] = await asUser(actor, () =>
    Promise.all([
      enabled.crm && actor.permissions.includes('contract.read')
        ? mySubmittedSigningRequests()
        : [],
      enabled.tasks && actor.permissions.includes('task.read.own') ? myTaskReviewRequests() : [],
      seesPayroll
        ? Promise.all(
            (['leave', 'loan', 'reimbursement'] as const).map(async (kind) => ({
              kind,
              rows: await listPayroll(kind, true),
            })),
          )
        : [],
    ]),
  );
  const pending =
    tasks.filter((task) => !task.review?.reviewedAt).length +
    contracts.filter((contract) => contract.status === 'pending' && contract.expiresAt > new Date())
      .length +
    payroll
      .flatMap((group) => group.rows)
      .filter((row) => ['pending', 'submitted', 'requested'].includes(String(row.status))).length;
  return (
    <ApprovalCard title="Sent by me" count={pending} id="sent-by-me">
      {enabled.tasks && actor.permissions.includes('task.read.own') && (
        <Card>
          <CardSection title="Task Reviews">
            {!tasks.length && (
              <p className="text-sm text-[var(--color-ink-muted)]">
                No task reviews submitted yet.
              </p>
            )}
            <ul className="divide-y divide-[var(--color-line)]">
              {tasks.map((task) => (
                <li
                  key={String(task._id)}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <Link className="underline underline-offset-4" href={`/tasks/${task._id}`}>
                    {task.number} · {task.title}
                  </Link>
                  <Badge>{task.review?.reviewedAt ? 'Reviewed' : 'Pending review'}</Badge>
                </li>
              ))}
            </ul>
          </CardSection>
        </Card>
      )}
      {enabled.crm && actor.permissions.includes('contract.read') && (
        <Card>
          <CardSection title="Signature Requests">
            {!contracts.length && (
              <p className="text-sm text-[var(--color-ink-muted)]">
                You have not sent any signature requests yet. Send an agreement from Contracts to
                track it here.
              </p>
            )}
            <ul className="divide-y divide-[var(--color-line)]">
              {contracts.map((contract) => (
                <li
                  key={String(contract._id)}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <Link
                    className="underline underline-offset-4"
                    href={`/contracts/${contract.contractId}`}
                  >
                    {contract.contractNumber} · {contract.customerName}
                  </Link>
                  <Badge>
                    {contract.status === 'pending' && contract.expiresAt < new Date()
                      ? 'Expired'
                      : contract.status === 'signed'
                        ? 'Signed'
                        : contract.status === 'cancelled'
                          ? 'Cancelled'
                          : 'Pending signature'}
                  </Badge>
                </li>
              ))}
            </ul>
          </CardSection>
        </Card>
      )}
      {seesPayroll && (
        <Card>
          <CardSection title="Leave, Advances & Reimbursements">
            {!payroll.some((group) => group.rows.length) && (
              <p className="text-sm text-[var(--color-ink-muted)]">
                No personal pay requests yet. Submit a request from My Pay once HR has linked your
                employee profile.
              </p>
            )}
            <ul className="divide-y divide-[var(--color-line)]">
              {payroll.flatMap(({ kind, rows }) =>
                rows.map((row) => (
                  <li
                    key={`${kind}-${row.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <Link
                      className="underline underline-offset-4"
                      href={
                        row.approvalRouting
                          ? `/approvals/payroll/${kind}/${row.id}`
                          : kind === 'leave'
                            ? `/payroll/my-pay#leave-${row.id}`
                            : '/payroll/my-pay#my-requests'
                      }
                    >
                      {kind === 'leave'
                        ? 'Leave'
                        : kind === 'loan'
                          ? 'Loan / advance'
                          : 'Reimbursement'}{' '}
                      · {appDateValue(row.from ?? row.startPeriod ?? row.date ?? '')}
                    </Link>
                    <span className="text-sm">
                      <Badge>{String(row.status).replaceAll('_', ' ')}</Badge>
                      {kind === 'leave' && (
                        <span className="ml-2">{leaveCoverLabel(row.coverStatus)}</span>
                      )}
                    </span>
                  </li>
                )),
              )}
            </ul>
            <Link
              href="/payroll/my-pay"
              className="mt-3 inline-block text-sm font-medium underline underline-offset-4"
            >
              Open My Pay
            </Link>
          </CardSection>
        </Card>
      )}
    </ApprovalCard>
  );
}
