import { redirect } from 'next/navigation';
import Link from 'next/link';
import { asUser, requireStaffUser } from '@/lib/session';
import { moduleAvailable } from '@/modules/core/services/module-access.service';
import { listPayroll, payrollStaff } from '@/modules/payroll/services/payroll.service';
import { Card, CardSection, PageHeader, Notice } from '@/components/ui';
import { PayrollForm } from './action-form';
export default async function PayrollPage() {
  const actor = await requireStaffUser();
  if (
    !actor.permissions.includes('payroll.read.all') &&
    actor.permissions.includes('payroll.read.own')
  )
    redirect('/payroll/my-pay');
  const enabled = await asUser(actor, () => moduleAvailable('payroll'));
  if (!enabled) {
    const staff = actor.role === 'platform_admin' ? await asUser(actor, payrollStaff) : [];
    const options = staff.map((u) => ({ value: String(u._id), label: `${u.name} (${u.email})` }));
    return (
      <>
        <PageHeader
          title="Payroll setup"
          description="Payroll is enabled explicitly for each workspace."
        />
        <Card>
          <CardSection title="Enable DigiSol payroll">
            <Notice>
              Salary access is granted separately to HR, approvers and Accounts. Zoho account
              mapping remains pending.
            </Notice>
            {actor.role === 'platform_admin' ? (
              <PayrollForm
                intent="initialize"
                label="Enable payroll for DigiSol"
                fields={[
                  {
                    key: 'hrIds',
                    label: 'HR users',
                    type: 'multiple',
                    options,
                    value: [],
                  },
                  {
                    key: 'approverIds',
                    label: 'Payroll approvers',
                    type: 'multiple',
                    options,
                    required: true,
                    value: [],
                  },
                  { key: 'accountsIds', label: 'Accounts users', type: 'multiple', options },
                ]}
              />
            ) : (
              <p>Ask the platform owner to enable Payroll.</p>
            )}
          </CardSection>
        </Card>
      </>
    );
  }
  if (!actor.permissions.includes('payroll.read.all'))
    return (
      <>
        <PageHeader title="Payroll" />
        <Link className="underline" href="/payroll/my-pay">
          Open My pay
        </Link>
      </>
    );
  const [employees, runs] = await asUser(actor, () =>
    Promise.all([listPayroll('employee'), listPayroll('run')]),
  );
  return (
    <>
      <PageHeader
        title="Monthly Payroll"
        description="Saved salaries are included automatically. Add monthly changes, review and record payment."
      />
      <div className="flex flex-wrap items-center gap-4">
        <Link
          className="rounded-lg bg-[var(--color-ink)] px-4 py-2 text-sm font-semibold text-[var(--color-surface)]"
          href="/payroll/runs"
        >
          Prepare / continue payroll →
        </Link>
        <Link className="text-sm underline" href="/payroll/salary-setup">
          Set up employee salaries
        </Link>
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-3 py-4">
        {[
          ['Employees', employees.length, 'employees'],
          [
            'Open runs',
            runs.filter((r) => !['paid', 'locked', 'cancelled'].includes(String(r.status))).length,
            'runs',
          ],
          [
            'Paid / locked runs',
            runs.filter((r) => ['paid', 'locked'].includes(String(r.status))).length,
            'reports',
          ],
        ].map(([label, value, path]) => (
          <div key={String(path)} className="space-y-1">
            <p className="text-sm text-[var(--color-ink-muted)]">{String(label)}</p>
            <Link href={`/payroll/${path}`} className="text-xl font-semibold tabular-nums">
              {value}
            </Link>
          </div>
        ))}
      </div>
      <section className="mt-5 space-y-2">
        <h2 className="text-sm font-semibold">Prepare → Review → Approve → Record payment</h2>
        <p className="text-sm text-[var(--color-ink-muted)]">
          Choose a month, add any overtime, additions or deductions, then calculate and review. An
          independent approver checks payroll before Accounts records payment.
        </p>
      </section>
      <details className="mt-5 text-sm">
        <summary className="cursor-pointer">Accounting export</summary>
        <p className="mt-2 text-[var(--color-ink-muted)]">
          Zoho account mapping is pending. Journal export remains unavailable.
        </p>
      </details>
    </>
  );
}
