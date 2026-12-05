'use client';
import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Field, Input, Select, Textarea, Notice } from '@/components/ui';
import { payrollAction } from './actions';
import type { SalaryStructureOption } from '@/modules/payroll/salary-entry';
import type { PayrollField } from './fields';
import { usePayrollDialogClose } from './payroll-dialog';
export function PayrollForm({
  intent,
  kind,
  fields = [],
  values = {},
  hidden = {},
  label = 'Save',
  salaryStructures = [],
  itemCalculations = {},
  removableItem = false,
}: {
  intent: string;
  kind?: string;
  fields?: PayrollField[];
  values?: Record<string, unknown>;
  hidden?: Record<string, string>;
  label?: string;
  salaryStructures?: SalaryStructureOption[];
  itemCalculations?: Record<string, string>;
  removableItem?: boolean;
}) {
  const [salaryMode, setSalaryMode] = useState(String(values.salaryMode ?? 'package'));
  const [structureId, setStructureId] = useState(String(values.structureId ?? ''));
  const [employeeId, setEmployeeId] = useState(String(values.employeeId ?? ''));
  const [advanced, setAdvanced] = useState(false);
  const [categoryCode, setCategoryCode] = useState(
    String(hidden.categoryCode ?? values.categoryCode ?? ''),
  );
  const [calculateItem, setCalculateItem] = useState(false);
  const closeDialog = usePayrollDialogClose();
  const categoryCalc = itemCalculations[categoryCode] ?? 'fixed';
  const calculationKeys = calculateItem
    ? categoryCalc === 'percent_of_value'
      ? ['value', 'rate']
      : categoryCalc === 'qty_x_rate'
        ? ['qty', 'unitRate']
        : categoryCalc === 'percent_of_component'
          ? ['componentCode', 'rate']
          : []
    : [];
  const [fixedAmounts, setFixedAmounts] = useState<Record<string, number>>(
    (values.amounts ?? {}) as Record<string, number>,
  );
  const selected = salaryStructures.find((s) => s.id === structureId);
  const fixed = kind === 'assignment' && Boolean(selected?.fixedComponents.length);
  const componentFields: PayrollField[] = fixed
    ? selected!.fixedComponents.map((c) => ({
        key: `amounts.${c.code}`,
        label: c.name,
        type: 'number',
        step: '0.01',
        min: 0,
        required: true,
        value: 0,
      }))
    : [];
  const visibleFields = fields.filter(
    (f) =>
      !(kind === 'structure' && salaryMode === 'fixed' && f.key.startsWith('percent')) &&
      !(
        intent === 'item' &&
        ['value', 'rate', 'qty', 'unitRate', 'componentCode'].includes(f.key) &&
        !calculationKeys.includes(f.key)
      ) &&
      !(intent === 'item' && f.key === 'amount' && calculateItem && categoryCalc !== 'fixed') &&
      !(intent === 'item' && !advanced && ['relatedLink', 'overrideReason'].includes(f.key)) &&
      !(fixed && f.key === 'package'),
  );
  if (fixed)
    visibleFields.splice(
      Math.max(
        0,
        visibleFields.findIndex((f) => f.key === 'reason'),
      ),
      0,
      ...componentFields,
    );
  const totalMinor = fixed
    ? selected!.fixedComponents
        .filter((c) => c.type === 'earning')
        .reduce((sum, c) => sum + Math.round(Number(fixedAmounts[c.code] ?? 0) * 100), 0)
    : 0;
  const currency =
    fields.find((f) => f.key === 'employeeId')?.options?.find((o) => o.value === employeeId)
      ?.currency ?? '';
  const [state, action, pending] = useActionState(payrollAction, {});
  const router = useRouter();
  useEffect(() => {
    if (state.success) {
      closeDialog?.();
      if (state.goto) router.push(state.goto);
      else router.refresh();
    }
  }, [state, router, closeDialog]);
  const get = (key: string) =>
    key
      .split('.')
      .reduce<unknown>(
        (obj, k) =>
          obj && typeof obj === 'object' ? (obj as Record<string, unknown>)[k] : undefined,
        values,
      );
  return (
    <form
      action={action}
      onReset={() => {
        setSalaryMode(String(values.salaryMode ?? 'package'));
        setStructureId(String(values.structureId ?? ''));
        setEmployeeId(String(values.employeeId ?? ''));
        setFixedAmounts((values.amounts ?? {}) as Record<string, number>);
      }}
      data-walkthrough={`payroll-form-${hidden.action || intent}`}
      className="space-y-4"
    >
      <input type="hidden" name="intent" value={intent} />
      {kind && <input type="hidden" name="recordKind" value={kind} />}
      {Object.entries(hidden).map(([key, value]) => (
        <input key={key} type="hidden" name={key} value={value} />
      ))}
      {values.id != null && <input type="hidden" name="id" value={String(values.id)} />}
      {values.version != null && (
        <input type="hidden" name="version" value={String(values.version)} />
      )}
      {intent === 'item' && categoryCode && categoryCalc !== 'fixed' && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={calculateItem}
            onChange={(e) => setCalculateItem(e.target.checked)}
          />
          Calculate from{' '}
          {categoryCalc === 'qty_x_rate'
            ? 'quantity and rate'
            : categoryCalc === 'percent_of_component'
              ? 'a salary component'
              : 'a percentage'}
        </label>
      )}
      <div className="grid items-start gap-4 sm:grid-cols-2">
        {visibleFields.map((field) => {
          const value = get(field.key) ?? field.value;
          const props = { name: field.key, required: field.required };
          const change = (value: string) => {
            if (field.key === 'salaryMode') setSalaryMode(value);
            if (field.key === 'structureId') {
              setStructureId(value);
              setFixedAmounts({});
            }
            if (field.key === 'employeeId') setEmployeeId(value);
            if (field.key === 'categoryCode') {
              setCategoryCode(value);
              setCalculateItem(false);
            }
            if (field.key.startsWith('amounts.'))
              setFixedAmounts((previous) => ({ ...previous, [field.key.slice(8)]: Number(value) }));
          };
          if (field.type === 'checkbox')
            return (
              <label
                className="flex min-h-10 items-center gap-2 text-sm sm:col-span-2"
                key={field.key}
              >
                <input type="checkbox" name={field.key} defaultChecked={Boolean(value)} />
                {field.label}
              </label>
            );
          return (
            <div
              className={
                field.type === 'textarea' ||
                field.type === 'multiple' ||
                field.type === 'file' ||
                (field.key === 'categoryCode' && calculateItem)
                  ? 'sm:col-span-2'
                  : undefined
              }
              key={field.key.startsWith('amounts.') ? `${structureId}:${field.key}` : field.key}
            >
              <Field label={field.label} hint={field.hint}>
                {field.type === 'select' || field.type === 'multiple' ? (
                  <div className="relative">
                    <Select
                      {...props}
                      aria-label={field.label}
                      className={
                        field.type === 'multiple' ? 'min-h-24' : 'h-10 appearance-none pr-9'
                      }
                      multiple={field.type === 'multiple'}
                      onChange={(event) => change(event.target.value)}
                      defaultValue={
                        Array.isArray(value)
                          ? value.map(String)
                          : value == null
                            ? ''
                            : String(value)
                      }
                    >
                      {field.type !== 'multiple' && <option value="">Choose…</option>}
                      {field.options?.map((option) => (
                        <option value={option.value} key={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                    {field.type !== 'multiple' && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[var(--color-ink-muted)]"
                      >
                        ⌄
                      </span>
                    )}
                  </div>
                ) : field.type === 'textarea' ? (
                  <Textarea
                    {...props}
                    className="min-h-20 resize-y"
                    rows={2}
                    defaultValue={Array.isArray(value) ? value.join('\n') : String(value ?? '')}
                  />
                ) : field.type === 'file' ? (
                  <Input
                    {...props}
                    className="min-h-10"
                    type="file"
                    accept={field.accept ?? '.xlsx'}
                  />
                ) : (
                  <Input
                    {...props}
                    className="h-10"
                    type={field.type ?? 'text'}
                    step={field.type === 'number' ? (field.step ?? '0.01') : undefined}
                    min={field.min}
                    onChange={(event) => change(event.target.value)}
                    defaultValue={String(value ?? '')}
                  />
                )}
              </Field>
            </div>
          );
        })}
      </div>
      {kind === 'structure' && salaryMode === 'fixed' && (
        <p className="text-sm text-[var(--color-ink-muted)]">
          Enter each employee’s exact component amounts in Salary History. Their monthly total is
          calculated there.
        </p>
      )}
      {fixed && (
        <p className="text-sm font-medium">
          Monthly total:{' '}
          <output aria-label="Monthly total">
            {currency} {Number.isFinite(totalMinor) ? (totalMinor / 100).toFixed(2) : '—'}
          </output>
        </p>
      )}
      {state.error && <Notice tone="alert">{state.error}</Notice>}
      {intent === 'item' && (
        <button
          className="block text-sm font-medium text-[var(--color-ink-muted)]"
          type="button"
          aria-expanded={advanced}
          onClick={() => setAdvanced(!advanced)}
        >
          {advanced ? '− Hide optional references' : '+ Optional reference / override reason'}
        </button>
      )}
      {state.message && <Notice tone="info">{state.message}</Notice>}
      <div
        className={`flex flex-wrap justify-end gap-2 ${fields.length ? 'border-t border-[var(--color-line)] pt-4' : ''}`}
      >
        {closeDialog && (
          <Button type="button" variant="secondary" onClick={closeDialog}>
            Cancel
          </Button>
        )}
        {removableItem && (
          <Button
            type="submit"
            name="submitIntent"
            value="removeItem"
            formNoValidate
            variant="danger"
            disabled={pending}
            loading={false}
          >
            Remove adjustment
          </Button>
        )}
        <Button type="submit" disabled={pending} loading={pending}>
          {label}
        </Button>
      </div>
    </form>
  );
}
