import {
  formatDate as appDate,
  formatDateValue as appDateValue,
  formatMonth as appMonth,
} from '@coex/shared/core/date-format';
import { asUser, requirePermission } from '@/lib/session';
import { Card, CardSection, PageHeader, Notice } from '@/components/ui';
import {
  listPayroll,
  leaveChoices,
  monthSummary,
  leaveCoverChoices,
} from '@/modules/payroll/services/payroll.service';
import { PayrollForm } from '../action-form';
import { payrollAttachments } from '@/modules/payroll/services/files.service';
import { FIELDS } from '../fields';
import { LeaveRequestSummary } from '../leave-request-summary';
import type { Payslip } from '@coex/shared/payroll/index';
export const metadata = { title: 'My Pay · Worktello' };

export default async function MyPayPage() {
  const actor = await requirePermission('payroll.read.own');
  const employees = await asUser(actor, () => listPayroll('employee', true));
  const employee = employees[0];
  if (!employee)
    return (
      <>
        <PageHeader title="My Pay" />
        <Notice>
          Your pay details will appear once HR links your employee profile. Please contact HR to get
          started.
        </Notice>
      </>
    );
  const [runs, leave, loans, expenses, types, colleagues] = await asUser(actor, () =>
    Promise.all([
      listPayroll('run', true),
      listPayroll('leave', true),
      listPayroll('loan', true),
      listPayroll('reimbursement', true),
      leaveChoices(true),
      leaveCoverChoices(),
    ]),
  );
  const coverChoices = colleagues.filter((colleague) => colleague.value !== actor.id);
  const receipts = await asUser(actor, () =>
    Promise.all(expenses.map((expense) => payrollAttachments(String(expense.id), true))),
  );
  const currentPeriod = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7);
  const summary = await asUser(actor, () => monthSummary(String(employee.id), currentPeriod, true));
  return (
    <>
      <PageHeader title="My Pay" description={`${employee.name} · ${employee.code}`} />
      <Card>
        <CardSection title="Payslips">
          {!runs.length && <p>No paid payslips yet.</p>}
          {runs.map((run) => {
            const slip = run.payslip as Payslip;
            return (
              <div className="my-3 flex flex-wrap justify-between gap-3" key={String(run.id)}>
                <span>
                  {appMonth(String(run.period))} · {slip.currency} {slip.net.toFixed(2)}
                </span>
                <div className="flex gap-3">
                  <a
                    className="underline"
                    href={`/api/payroll/runs/${run.id}/payslip?employeeId=${employee.id}&own=true`}
                  >
                    Payslip
                  </a>
                  <a
                    className="underline"
                    href={`/api/payroll/runs/${run.id}/payslip?employeeId=${employee.id}&own=true&bank=true`}
                  >
                    Bank copy
                  </a>
                </div>
              </div>
            );
          })}
        </CardSection>
      </Card>
      <Card>
        <CardSection title={`My Leave · ${appMonth(currentPeriod)}`}>
          <p>
            Leave taken:{' '}
            {summary.leave.taken.map((t) => `${t.name}: ${t.days} days`).join(', ') || 'None'}.
          </p>
          {summary.leave.balances.map((b) => (
            <p key={b.code}>
              {b.name} balance: {b.balance} days
            </p>
          ))}
        </CardSection>
      </Card>
      <div className="grid gap-5 lg:grid-cols-3">
        {(['leave', 'loan', 'reimbursement'] as const).map((kind) => (
          <Card key={kind}>
            <details className="p-4">
              <summary className="cursor-pointer text-sm font-semibold">
                {kind === 'leave'
                  ? 'Request leave'
                  : kind === 'loan'
                    ? 'Request loan / advance'
                    : 'Submit a reimbursement'}
              </summary>
              <div className="mt-4">
                <PayrollForm
                  intent="save"
                  kind={kind}
                  hidden={{ self: 'true' }}
                  fields={FIELDS[kind]
                    .filter((f) => f.key !== 'employeeId')
                    .map((f) =>
                      f.key === 'typeCode'
                        ? { ...f, options: types }
                        : f.key === 'coverUserId'
                          ? { ...f, options: coverChoices }
                          : f,
                    )}
                />
              </div>
            </details>
          </Card>
        ))}
      </div>
      {expenses.length > 0 && (
        <Card>
          <CardSection title="My Receipts">
            {expenses.map((expense, index) => (
              <div className="my-3" key={String(expense.id)}>
                <p>
                  {String(expense.category)} · {appDate(String(expense.date))} ·{' '}
                  {String(expense.status)}
                </p>
                {receipts[index].map((file) => (
                  <a
                    key={file.id}
                    className="mr-3 underline"
                    href={`/api/payroll/files/${file.id}`}
                  >
                    {file.name}
                  </a>
                ))}
                {expense.status === 'submitted' && (
                  <PayrollForm
                    intent="upload"
                    kind="reimbursement"
                    hidden={{ recordId: String(expense.id) }}
                    label="Add receipt"
                    fields={[
                      {
                        key: 'attachment',
                        label: 'Receipt PDF or image (up to 3 MB)',
                        type: 'file',
                        accept: '.pdf,.png,.jpg,.jpeg,.webp',
                        required: true,
                      },
                    ]}
                  />
                )}
              </div>
            ))}
          </CardSection>
        </Card>
      )}
      <Card>
        <CardSection title="My Requests">
          <span id="my-requests" className="scroll-mt-24" />
          {!leave.length && !loans.length && !expenses.length && <p>No requests yet.</p>}
          {leave.map((row) => (
            <LeaveRequestSummary
              key={String(row.id)}
              row={row}
              coverChoices={coverChoices}
              types={types}
            />
          ))}
          {[...loans, ...expenses].map((row) => (
            <p className="my-2 text-sm" key={String(row.id)}>
              {String(row.typeCode ?? row.kind ?? row.category)} ·{' '}
              {appDateValue(row.from ?? row.startPeriod ?? row.date)} ·{' '}
              {row.amount != null
                ? `${employee.currency} ${row.amount}`
                : row.principal != null
                  ? `${employee.currency} ${row.principal}`
                  : ''}{' '}
              · {String(row.status)}
            </p>
          ))}
        </CardSection>
      </Card>
    </>
  );
}
