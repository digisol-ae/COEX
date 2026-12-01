import { z } from 'zod';
import { SalaryComponent } from '@coex/shared/payroll/schemas';
import { resolveComponents } from '@coex/shared/payroll/engine';

const money = z
  .number()
  .finite()
  .nonnegative()
  .refine(
    (n) =>
      Number.isSafeInteger(Math.round(n * 100)) &&
      Math.abs(n * 100 - Math.round(n * 100)) < 0.0000001,
    'Use at most two decimal places.',
  );
export const SalaryDefinition = z.object({
  employeeId: z.string().regex(/^[a-f\d]{24}$/i),
  expectedAssignmentId: z.string(),
  effectiveFrom: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])-01$/, 'Choose the effective payroll month.'),
  package: money.refine((n) => n > 0, 'Enter a positive monthly salary.'),
  reason: z.string().trim().min(1).max(500),
  parts: z
    .array(
      z.object({
        code: z.string().regex(/^[A-Z][A-Z0-9_]{1,19}$/),
        name: z.string().trim().min(1).max(80),
        type: z.enum(['earning', 'deduction']).default('earning'),
        mode: z.enum(['fixed', 'percent']),
        value: money,
      }),
    )
    .max(40),
});
export type SalaryDefinitionInput = z.infer<typeof SalaryDefinition>;

/** A fresh immutable structure and assignment; monthly adjustments never enter this definition. */
export function buildSalaryDefinition(raw: unknown) {
  const input = SalaryDefinition.parse(raw);
  const codes = ['BASIC', ...input.parts.map((p) => p.code)];
  const names = ['basic salary', ...input.parts.map((p) => p.name.toLowerCase())];
  if (new Set(codes).size !== codes.length || new Set(names).size !== names.length)
    throw new Error('Use a unique name and code for each salary component.');
  const common = {
    prorate: true,
    glAccount: 'Salaries & Other Benefits',
    postTo: 'employee' as const,
    showOnPayslip: true,
  };
  const components = [
    SalaryComponent.parse({
      ...common,
      code: 'BASIC',
      name: 'Basic salary',
      type: 'earning',
      calc: { kind: 'balance' },
    }),
    ...input.parts.map((p) =>
      SalaryComponent.parse({
        ...common,
        code: p.code,
        name: p.name,
        type: p.type,
        calc: p.mode === 'fixed' ? { kind: 'fixed' } : { kind: 'package_percent', rate: p.value },
      }),
    ),
  ];
  const amounts = Object.fromEntries(
    input.parts.filter((p) => p.mode === 'fixed').map((p) => [p.code, p.value]),
  );
  const resolved = resolveComponents(components, amounts, input.package);
  const deductions = components
    .filter((c) => c.type === 'deduction')
    .reduce((sum, c) => sum + resolved.get(c.code)!, 0);
  if (deductions > Math.round(input.package * 100))
    throw new Error('Salary deductions exceed the monthly salary.');
  return { input, components, amounts };
}
