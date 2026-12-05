import type { ReactNode } from 'react';
import type { Adjustment } from '@coex/shared/payroll/index';
import { PayrollDialog } from './payroll-dialog';
import { PayrollForm } from './action-form';
import { ITEM_FIELDS } from './fields';

export function RunAdjustments({
  runId,
  employeeId,
  employeeName,
  currency,
  items,
  categories,
  editable,
  approver,
  attendance,
}: {
  runId: string;
  employeeId: string;
  employeeName: string;
  currency: string;
  items: Adjustment[];
  categories: Record<string, unknown>[];
  editable: boolean;
  approver: boolean;
  attendance?: ReactNode;
}) {
  const calculations = Object.fromEntries(
    categories.map((c) => [String(c.code), String(c.calc ?? 'fixed')]),
  );
  const fields = ITEM_FIELDS.map((f) => ({
    ...f,
    ...(f.key === 'amount'
      ? { label: `Amount (${currency})`, required: true }
      : f.key === 'value'
        ? { label: `Base amount (${currency})` }
        : f.key === 'rate'
          ? { label: 'Rate (%)' }
          : f.key === 'componentCode'
            ? { label: 'Salary component' }
            : f.key === 'note'
              ? { label: 'Reason / note' }
              : {}),
  }));
  return (
    <section className="space-y-3" aria-label={`${employeeName} monthly adjustments`}>
      <div className="flex flex-wrap items-center gap-2">
        {attendance}
        {editable &&
          (['earning', 'deduction'] as const).map((type) => (
            <PayrollDialog
              key={type}
              label={type === 'earning' ? '+ Add earning' : '+ Add deduction'}
              title={type === 'earning' ? 'Add earning' : 'Add deduction'}
              description={`${employeeName} · This payroll month only`}
            >
              <PayrollForm
                intent="item"
                label={type === 'earning' ? 'Add earning' : 'Add deduction'}
                hidden={{ runId, employeeId }}
                itemCalculations={calculations}
                fields={[
                  {
                    key: 'categoryCode',
                    label: 'Pay item',
                    type: 'select',
                    required: true,
                    options: categories
                      .filter((c) => c.type === type && c.active !== false)
                      .map((c) => ({ value: String(c.code), label: String(c.name) })),
                  },
                  ...fields,
                ]}
              />
            </PayrollDialog>
          ))}
      </div>
      {!items.length ? (
        <p className="text-sm text-[var(--color-ink-muted)]">No monthly adjustments.</p>
      ) : (
        <div className="divide-y divide-[var(--color-line)]">
          {items.map((item, index) => (
            <div
              key={index}
              className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm"
            >
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="text-[var(--color-ink-muted)]">
                  {item.type === 'earning' ? 'Addition' : 'Deduction'}
                  {item.note ? ` · ${item.note}` : ''}
                </p>
                {item.approval?.required && !item.approval.approvedBy && (
                  <p className="text-[var(--color-status-warn)]">Approval required</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="tabular-nums">
                  {currency} {item.amount.toFixed(2)}
                </span>
                {editable && (
                  <PayrollDialog
                    label="Edit"
                    title={`Edit ${item.name}`}
                    description={`${employeeName} · This payroll month only`}
                  >
                    <PayrollForm
                      intent="item"
                      label="Save adjustment"
                      removableItem={item.source !== 'auto'}
                      itemCalculations={calculations}
                      hidden={{ runId, employeeId, index: String(index), categoryCode: item.code }}
                      values={{ amount: item.amount, note: item.note }}
                      fields={fields}
                    />
                  </PayrollDialog>
                )}
                {approver && item.approval?.required && !item.approval.approvedBy && (
                  <PayrollForm
                    intent="approveItem"
                    hidden={{ runId, employeeId, index: String(index) }}
                    label="Approve adjustment"
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
