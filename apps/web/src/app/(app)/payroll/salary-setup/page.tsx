import { formatDate as appDate } from '@coex/shared/core/date-format';
import Link from 'next/link';
import { asUser, requirePermission } from '@/lib/session';
import { listPayroll } from '@/modules/payroll/services/payroll.service';
import { PageHeader, Table, Th, Td, Badge } from '@/components/ui';
import { resolveComponents } from '@coex/shared/payroll/engine';
import type { SalaryComponent } from '@coex/shared/payroll/schemas';
import type { SalaryDefinitionInput } from '@/modules/payroll/salary-definition';
import { SalaryEditor } from './salary-editor';
import { PayrollDialog } from '../payroll-dialog';

export default async function SalarySetupPage() {
  const actor = await requirePermission('payroll.read.all');
  const [employees, assignments, structures] = await asUser(actor, () =>
    Promise.all([listPayroll('employee'), listPayroll('assignment'), listPayroll('structure')]),
  );
  const canEdit = actor.permissions.includes('payroll.manage');
  return (
    <div className="space-y-5">
      <PageHeader
        title="Salary Setup"
        description="Define each employee’s salary and breakup once. Monthly payroll uses it automatically."
      />
      <div className="flex flex-wrap gap-4 text-sm">
        <Link className="underline" href="/payroll/employees">
          Employee profiles
        </Link>
        <Link className="underline" href="/payroll/structures">
          Reusable structures
        </Link>
        <Link
          data-walkthrough="payroll-nav-categories"
          className="underline"
          href="/payroll/categories"
        >
          Adjustment types
        </Link>
        <Link className="underline" href="/payroll/settings">
          Payroll settings
        </Link>
      </div>
      {!employees.length && <p>Add an employee profile to set their salary.</p>}
      {employees.map((employee) => {
        const history = assignments
          .filter((a) => a.employeeId === employee.id)
          .sort((a, b) => String(b.effectiveFrom).localeCompare(String(a.effectiveFrom)));
        const latest = history[0],
          structure = structures.find((s) => s.id === latest?.structureId);
        const components = (structure?.components ?? []) as SalaryComponent[];
        let monthly = Number(latest?.package ?? 0);
        const resolved = latest
          ? resolveComponents(
              components,
              (latest.amounts ?? {}) as Record<string, number>,
              latest.package == null ? undefined : Number(latest.package),
            )
          : new Map<string, number>();
        if (latest?.package == null)
          monthly = components
            .filter((c) => c.type === 'earning')
            .reduce((s, c) => s + Number(resolved.get(c.code) ?? 0) / 100, 0);
        const initial: SalaryDefinitionInput = {
          employeeId: String(employee.id),
          expectedAssignmentId: String(latest?.id ?? ''),
          effectiveFrom: '',
          package: monthly,
          reason: '',
          parts: components
            .filter((c) => c.code !== 'BASIC')
            .map((c) => ({
              code: c.code,
              name: c.name,
              type: c.type,
              mode: c.calc.kind === 'package_percent' ? 'percent' : 'fixed',
              value:
                c.calc.kind === 'package_percent'
                  ? c.calc.rate
                  : Number(resolved.get(c.code) ?? 0) / 100,
            })),
        };
        return (
          <section
            key={String(employee.id)}
            className="space-y-3 border-b border-[var(--color-line)] py-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">{String(employee.name)}</h2>
                <p className="text-sm text-[var(--color-ink-muted)]">
                  {String(employee.code)} ·{' '}
                  {String(employee.designation ?? employee.department ?? '')}
                </p>
              </div>
              <div className="text-right tabular-nums">
                <p className="font-semibold">
                  {latest
                    ? `${employee.currency} ${monthly.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : 'Salary not set'}
                </p>
                {latest && (
                  <p className="text-sm text-[var(--color-ink-muted)]">
                    Latest effective date: {appDate(String(latest.effectiveFrom))}
                  </p>
                )}
              </div>
            </div>
            {canEdit && (
              <PayrollDialog
                label={latest ? 'Change salary' : 'Set salary & breakup'}
                title={`${employee.name} · Salary breakup`}
                description="Fixed amounts or percentages within the total monthly salary."
                wide
              >
                <SalaryEditor
                  key={String(latest?.id ?? employee.id)}
                  initial={initial}
                  currency={String(employee.currency)}
                />
              </PayrollDialog>
            )}
            {latest && (
              <details>
                <summary className="cursor-pointer text-sm font-medium underline">
                  View salary breakup & history
                </summary>
                <div className="mt-4 space-y-4">
                  {latest && (
                    <Table>
                      <thead>
                        <tr>
                          <Th>Component</Th>
                          <Th>Monthly amount</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {components.map((c) => (
                          <tr key={c.code}>
                            <Td>
                              {c.name}
                              {c.type === 'deduction' ? ' (deduction)' : ''}
                            </Td>
                            <Td>
                              {String(employee.currency)}{' '}
                              {(Number(resolved.get(c.code) ?? 0) / 100).toFixed(2)}
                            </Td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                  {!!history.length && (
                    <details>
                      <summary className="cursor-pointer text-sm underline">
                        Salary history ({history.length})
                      </summary>
                      <div className="mt-3 space-y-2 text-sm">
                        {history.map((a) => (
                          <p key={String(a.id)}>
                            {appDate(String(a.effectiveFrom))} ·{' '}
                            {String(a.reason ?? 'Salary assignment')} <Badge>Saved</Badge>
                          </p>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              </details>
            )}
          </section>
        );
      })}
      <details>
        <summary className="cursor-pointer text-sm font-medium">More setup options</summary>
        <div className="mt-3 flex flex-wrap gap-4 text-sm">
          <Link className="underline" href="/payroll/recurring">
            Recurring extras
          </Link>
          <Link className="underline" href="/payroll/commissions">
            Commission plans
          </Link>
          <Link className="underline" href="/payroll/import">
            Import opening data
          </Link>
          <Link className="underline" href="/payroll/assignments">
            Advanced salary assignments
          </Link>
        </div>
      </details>
    </div>
  );
}
