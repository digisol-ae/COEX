'use client';
import { useActionState, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Field, Input, Select, Textarea, Notice } from '@/components/ui';
import { payrollAction } from './actions';
import type { SalaryStructureOption } from '@/modules/payroll/salary-entry';
import type { PayrollField } from './fields';
export function PayrollForm({
  intent,
  kind,
  fields = [],
  values = {},
  hidden = {},
  label = 'Save',
  salaryStructures = [],
}: {
  intent: string;
  kind?: string;
  fields?: PayrollField[];
  values?: Record<string, unknown>;
  hidden?: Record<string, string>;
  label?: string;
  salaryStructures?: SalaryStructureOption[];
}) {
  const [salaryMode, setSalaryMode] = useState(String(values.salaryMode ?? 'package'));
  const [structureId, setStructureId] = useState(String(values.structureId ?? ''));
  const [employeeId, setEmployeeId] = useState(String(values.employeeId ?? ''));
  const [advanced, setAdvanced] = useState(false);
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
        !advanced &&
        [
          'value',
          'rate',
          'qty',
          'unitRate',
          'componentCode',
          'relatedLink',
          'overrideReason',
        ].includes(f.key)
      ) &&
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
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    },
    [],
  );
  const [state, action, pending] = useActionState(payrollAction, {});
  const router = useRouter();
  useEffect(() => {
    if (state.success) {
      if (state.goto) router.push(state.goto);
      else router.refresh();
    }
  }, [state, router]);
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
      onChange={
        intent === 'input'
          ? (event) => {
              const form = event.currentTarget;
              if (saveTimer.current) clearTimeout(saveTimer.current);
              saveTimer.current = setTimeout(() => form.requestSubmit(), 600);
            }
          : undefined
      }
      className="space-y-3"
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
      <div className="grid gap-3 sm:grid-cols-2">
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
            if (field.key.startsWith('amounts.'))
              setFixedAmounts((previous) => ({ ...previous, [field.key.slice(8)]: Number(value) }));
          };
          if (field.type === 'checkbox')
            return (
              <label className="flex items-center gap-2 text-sm" key={field.key}>
                <input type="checkbox" name={field.key} defaultChecked={Boolean(value)} />
                {field.label}
              </label>
            );
          return (
            <Field
              key={field.key.startsWith('amounts.') ? `${structureId}:${field.key}` : field.key}
              label={field.label}
            >
              {field.type === 'select' || field.type === 'multiple' ? (
                <Select
                  {...props}
                  multiple={field.type === 'multiple'}
                  onChange={(event) => change(event.target.value)}
                  defaultValue={
                    Array.isArray(value) ? value.map(String) : value == null ? '' : String(value)
                  }
                >
                  {field.type !== 'multiple' && <option value="">Choose…</option>}
                  {field.options?.map((option) => (
                    <option value={option.value} key={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              ) : field.type === 'textarea' ? (
                <Textarea
                  {...props}
                  defaultValue={Array.isArray(value) ? value.join('\n') : String(value ?? '')}
                />
              ) : field.type === 'file' ? (
                <Input {...props} type="file" accept={field.accept ?? '.xlsx'} />
              ) : (
                <Input
                  {...props}
                  type={field.type ?? 'text'}
                  step={field.type === 'number' ? (field.step ?? '0.01') : undefined}
                  min={field.min}
                  onChange={(event) => change(event.target.value)}
                  defaultValue={String(value ?? '')}
                />
              )}
            </Field>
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
          className="block text-sm underline"
          type="button"
          aria-expanded={advanced}
          onClick={() => setAdvanced(!advanced)}
        >
          {advanced
            ? 'Hide calculations & references'
            : 'Use percentage, quantity × rate or related reference'}
        </button>
      )}
      {state.message && <Notice tone="info">{state.message}</Notice>}
      <Button type="submit" disabled={pending} loading={pending}>
        {label}
      </Button>
    </form>
  );
}
