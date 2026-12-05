'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Field, Input, Select, Notice } from '@/components/ui';
import {
  buildSalaryDefinition,
  type SalaryDefinitionInput,
} from '@/modules/payroll/salary-definition';
import { payrollAction } from '../actions';
import { usePayrollDialogClose } from '../payroll-dialog';
import { IconButton } from '@/components/ui/icon-button';

export function SalaryEditor({
  initial,
  currency,
}: {
  initial: SalaryDefinitionInput;
  currency: string;
}) {
  const [definition, setDefinition] = useState(initial);
  const [state, action, pending] = useActionState(payrollAction, {});
  const router = useRouter();
  const closeDialog = usePayrollDialogClose();
  useEffect(() => {
    if (state.success) {
      closeDialog?.();
      router.refresh();
    }
  }, [state, router, closeDialog]);
  const money = (n: number) =>
    `${currency} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const amounts = definition.parts.map(
    (p) =>
      Math.round((p.mode === 'percent' ? (definition.package * p.value) / 100 : p.value) * 100) /
      100,
  );
  const basic =
    definition.package -
    definition.parts.reduce((s, p, i) => s + (p.type === 'earning' ? amounts[i] : 0), 0);
  let error = '';
  try {
    buildSalaryDefinition(definition);
  } catch (e) {
    error = e instanceof Error ? e.message : 'Check the salary breakdown.';
  }
  const update = (index: number, patch: Partial<SalaryDefinitionInput['parts'][number]>) =>
    setDefinition((d) => ({
      ...d,
      parts: d.parts.map((p, i) => (i === index ? { ...p, ...patch } : p)),
    }));
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="intent" value="defineSalary" />
      <input type="hidden" name="definition" value={JSON.stringify(definition)} />
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={`Total monthly salary (${currency})`}>
              <Input
                className="h-10"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={definition.package || ''}
                onChange={(e) => setDefinition({ ...definition, package: Number(e.target.value) })}
              />
            </Field>
            <Field label="Effective payroll month">
              <Input
                className="h-10"
                type="month"
                required
                value={definition.effectiveFrom.slice(0, 7)}
                onChange={(e) =>
                  setDefinition({
                    ...definition,
                    effectiveFrom: e.target.value ? `${e.target.value}-01` : '',
                  })
                }
              />
            </Field>
          </div>
          <p className="text-sm text-[var(--color-ink-muted)]">
            Allowances form part of the total salary. Basic salary is the remaining balance.
          </p>
          {definition.parts.map((p, i) => (
            <div key={p.code} className="space-y-2 border-b border-[var(--color-line)] pb-3">
              <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,.7fr)_auto]">
                <Field label={p.type === 'deduction' ? 'Salary deduction' : 'Component name'}>
                  <Input
                    className="h-10"
                    aria-label={`Component ${i + 1} name`}
                    required
                    maxLength={80}
                    value={p.name}
                    onChange={(e) => update(i, { name: e.target.value })}
                  />
                </Field>
                <Field label="Calculation">
                  <Select
                    className="h-10"
                    aria-label={`Component ${i + 1} calculation`}
                    value={p.mode}
                    onChange={(e) => update(i, { mode: e.target.value as 'fixed' | 'percent' })}
                  >
                    <option value="fixed">Fixed amount</option>
                    <option value="percent">Percentage</option>
                  </Select>
                </Field>
                <Field label={p.mode === 'percent' ? 'Rate (%)' : 'Amount'}>
                  <Input
                    className="h-10"
                    aria-label={`Component ${i + 1} value`}
                    type="number"
                    min="0"
                    max={p.mode === 'percent' ? 100 : undefined}
                    step="0.01"
                    required
                    value={p.value}
                    onChange={(e) => update(i, { value: Number(e.target.value) })}
                  />
                </Field>
                <div className="flex justify-end pb-1">
                  <IconButton
                    icon="remove"
                    label={`Remove ${p.name || 'component'}`}
                    onClick={() =>
                      setDefinition({
                        ...definition,
                        parts: definition.parts.filter((_, j) => i !== j),
                      })
                    }
                  />
                </div>
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant="secondary"
            disabled={definition.parts.length >= 40}
            onClick={() =>
              setDefinition({
                ...definition,
                parts: [
                  ...definition.parts,
                  {
                    code: `C_${crypto.randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase()}`,
                    name: '',
                    type: 'earning',
                    mode: 'fixed',
                    value: 0,
                  },
                ],
              })
            }
          >
            + Add salary component
          </Button>
          <Field label="Reason for setting or changing salary">
            <Input
              className="h-10"
              required
              maxLength={500}
              value={definition.reason}
              onChange={(e) => setDefinition({ ...definition, reason: e.target.value })}
            />
          </Field>
        </div>
        <div className="space-y-3">
          <h3 className="font-semibold">Salary breakdown</h3>
          <dl className="space-y-3 text-sm tabular-nums" aria-live="polite">
            <div className="flex justify-between gap-3">
              <dt>Basic salary</dt>
              <dd>{money(basic)}</dd>
            </div>
            {definition.parts.map((p, i) => (
              <div key={p.code} className="flex justify-between gap-3">
                <dt>
                  {p.name || 'New component'}
                  {p.type === 'deduction' ? ' (deduction)' : ''}
                </dt>
                <dd className="whitespace-nowrap">{money(amounts[i])}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-3 border-t border-[var(--color-line)] pt-3 font-semibold">
              <dt>Total monthly salary</dt>
              <dd>{money(definition.package)}</dd>
            </div>
          </dl>
          <p className="text-sm text-[var(--color-ink-muted)]">
            Percentages use the total monthly salary. Existing salary history and calculated
            payslips are preserved.
          </p>
        </div>
      </div>
      {error && (
        <p className="text-sm text-[var(--color-ink-muted)]">
          Complete the total, effective date, unique component names and reason. Components must fit
          within the total salary.
        </p>
      )}
      {state.error && <Notice tone="alert">{state.error}</Notice>}
      {state.success && (
        <Notice>
          Salary saved. It will be used when the applicable payroll month is next calculated.
        </Notice>
      )}
      <div className="flex justify-end gap-2 border-t border-[var(--color-line)] pt-4">
        {closeDialog && (
          <Button type="button" variant="secondary" onClick={closeDialog}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={pending || Boolean(error)} loading={pending}>
          Save salary &amp; breakup
        </Button>
      </div>
    </form>
  );
}
