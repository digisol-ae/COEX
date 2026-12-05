import { formatDate as appDate } from '@coex/shared/core/date-format';
import Link from 'next/link';
import { asUser, requireStaffUser } from '@/lib/session';
import { myContractSigningRequests } from '@/modules/crm/services/agreement-signature.service';
import { myTaskReviewApprovals } from '@/modules/core/services/request-center.service';
import {
  pendingLeaveApprovals,
  pendingLegacyFinanceApprovals,
  myLeaveCoverAssignments,
} from '@/modules/payroll/services/payroll.service';
import { assignedPayrollRequests } from '@/modules/payroll/services/approval-policy.service';
import { moduleAvailable } from '@/modules/core/services/module-access.service';
import { PageHeader } from '@/components/ui';
import { LiveRefresh } from '@/components/ui/live-refresh';
import { ApprovalCard } from './approval-card';
import { CoverRequestList } from './cover-request-list';
import SubmittedRequests from '../requests/submitted-requests';
export const metadata = { title: 'Approvals · Worktello' };
export default async function ApprovalsPage() {
  const actor = await requireStaffUser();
  const enabled = await asUser(actor, async () => ({
    tasks: await moduleAvailable('tasks'),
    crm: await moduleAvailable('crm'),
    payroll: await moduleAvailable('payroll'),
  }));
  const tasksAllowed = enabled.tasks && actor.permissions.includes('task.read.own');
  const contractsAllowed = enabled.crm && actor.permissions.includes('contract.read');
  const payrollAllowed = enabled.payroll && actor.permissions.includes('payroll.read.own');
  const hr = enabled.payroll && actor.permissions.includes('payroll.manage');
  const [contracts, tasks, leave, routed, covers, legacyFinance] = await asUser(actor, () =>
    Promise.all([
      contractsAllowed ? myContractSigningRequests() : [],
      tasksAllowed ? myTaskReviewApprovals() : [],
      hr ? pendingLeaveApprovals() : [],
      payrollAllowed ? assignedPayrollRequests() : [],
      payrollAllowed ? myLeaveCoverAssignments() : [],
      hr ? pendingLegacyFinanceApprovals() : [],
    ]),
  );
  const decisions = routed.filter((request) => request.canDecide);
  const leaveRows = new Map<string, { id: string; label: string; href: string }>();
  for (const request of leave)
    leaveRows.set(request.id, {
      id: request.id,
      label: `${request.name} · ${appDate(request.from)} → ${appDate(request.to)}`,
      href: `/payroll/leave#leave-${request.id}`,
    });
  // A routed request is actionable only for its assigned approver, even when HR can inspect it.
  for (const request of routed.filter((request) => request.kind === 'leave'))
    leaveRows.delete(request.id);
  for (const request of decisions.filter((request) => request.kind === 'leave'))
    leaveRows.set(request.id, {
      id: request.id,
      label: `${request.employeeName} · ${appDate(request.from)} → ${appDate(request.to)}`,
      href: `/approvals/payroll/leave/${request.id}`,
    });
  const expenses = decisions.filter(
    (request) => request.kind === 'loan' || request.kind === 'reimbursement',
  );
  const submitted = await SubmittedRequests();
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageHeader
        title="Approvals"
        description="Respond to requests assigned to you and follow the requests you sent. Counts show pending actions, not unread items."
        titleExtra={<LiveRefresh />}
      />
      {(hr || payrollAllowed) && (
        <ApprovalCard id="leave-requests" title="Leave Requests" count={leaveRows.size}>
          <Rows rows={[...leaveRows.values()]} empty="No leave requests awaiting your decision." />
        </ApprovalCard>
      )}
      {(hr || payrollAllowed) && (
        <ApprovalCard
          id="expense-requests"
          title="Expense & Reimbursement Requests"
          count={expenses.length + legacyFinance.length}
        >
          <Rows
            rows={[
              ...expenses.map((request) => ({
                id: `${request.kind}-${request.id}`,
                label: `${request.employeeName} · ${request.kind === 'loan' ? 'Loan / advance' : 'Reimbursement'}`,
                href: `/approvals/payroll/${request.kind}/${request.id}`,
              })),
              ...legacyFinance.map((request) => ({
                id: `legacy-${request.kind}-${request.id}`,
                label: `${request.name} · ${request.kind === 'loan' ? 'Loan / advance' : 'Reimbursement'}`,
                href: request.kind === 'loan' ? '/payroll/loans' : '/payroll/reimbursements',
              })),
            ]}
            empty="No expense requests awaiting your decision."
          />
        </ApprovalCard>
      )}
      {contractsAllowed && (
        <ApprovalCard
          id="contract-signatures"
          title="Contracts for Signature"
          count={contracts.length}
        >
          <Rows
            rows={contracts.map((contract) => ({
              id: String(contract._id),
              label: `${contract.contractNumber} · ${contract.customerName}`,
              href: `/approvals/${contract._id}`,
            }))}
            empty="No contracts awaiting your signature."
          />
        </ApprovalCard>
      )}
      {tasksAllowed && (
        <ApprovalCard id="task-reviews" title="Tasks for Review" count={tasks.length}>
          <Rows
            rows={tasks.map((task) => ({
              id: String(task._id),
              label: `${task.number} · ${task.title}`,
              href: `/tasks/${task._id}`,
            }))}
            empty="No tasks awaiting your review."
          />
        </ApprovalCard>
      )}
      {payrollAllowed && (
        <ApprovalCard
          id="cover-requests"
          title="Cover Requests"
          count={covers.filter((request) => request.canRespond).length}
        >
          {covers.length ? (
            <CoverRequestList requests={covers} />
          ) : (
            <p className="text-sm text-[var(--color-ink-muted)]">
              No cover requests assigned to you.
            </p>
          )}
        </ApprovalCard>
      )}
      {submitted}
    </div>
  );
}
function Rows({
  rows,
  empty,
}: {
  rows: { id: string; label: string; href: string }[];
  empty: string;
}) {
  return rows.length ? (
    <ul className="divide-y divide-[var(--color-line)]">
      {rows.map((row) => (
        <li key={row.id} className="py-3">
          <Link className="text-sm underline" href={row.href}>
            {row.label}
          </Link>
        </li>
      ))}
    </ul>
  ) : (
    <p className="text-sm text-[var(--color-ink-muted)]">{empty}</p>
  );
}
