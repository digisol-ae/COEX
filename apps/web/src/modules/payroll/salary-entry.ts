import type { SalaryComponent } from '@coex/shared/payroll/schemas';

export type FixedComponent = Pick<SalaryComponent, 'code' | 'name' | 'type'>;
export type SalaryStructureOption = { id: string; name: string; fixedComponents: FixedComponent[] };
export function isFixedSalary(components: SalaryComponent[]): boolean {
  return (
    Array.isArray(components) &&
    components.length > 0 &&
    components.every((c) => c?.calc?.kind === 'fixed')
  );
}
export function salaryStructureComponents(
  base: SalaryComponent[],
  mode: string,
  rates: number[],
): SalaryComponent[] {
  if (!['package', 'fixed'].includes(mode))
    throw new Error('Choose a valid salary calculation mode.');
  return base.map((component, index) =>
    mode === 'fixed'
      ? { ...component, calc: { kind: 'fixed' as const } }
      : index < 6
        ? { ...component, calc: { kind: 'package_percent' as const, rate: rates[index] } }
        : component,
  );
}
export function fixedSalaryAssignment(
  components: SalaryComponent[],
  raw: unknown,
  packageValue?: unknown,
) {
  if (!isFixedSalary(components)) throw new Error('Choose a fixed-amount salary structure.');
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new Error('Enter fixed salary component amounts.');
  const input = raw as Record<string, unknown>,
    allowed = new Set(components.map((c) => c.code));
  if (Object.keys(input).some((code) => !allowed.has(code)))
    throw new Error('Unknown fixed salary component.');
  const amounts: Record<string, number> = {};
  let grossMinor = 0;
  for (const component of components) {
    const amount = input[component.code] ?? 0;
    if (
      typeof amount !== 'number' ||
      !Number.isFinite(amount) ||
      amount < 0 ||
      !Number.isSafeInteger(Math.round(amount * 100)) ||
      Math.abs(amount * 100 - Math.round(amount * 100)) > 0.0000001
    )
      throw new Error(
        `Enter ${component.name} as a non-negative amount with at most two decimal places.`,
      );
    amounts[component.code] = Math.round(amount * 100) / 100;
    if (component.type === 'earning') grossMinor += Math.round(amount * 100);
  }
  if (!Number.isSafeInteger(grossMinor)) throw new Error('Fixed salary total is too large.');
  const total = grossMinor / 100;
  if (
    packageValue !== undefined &&
    (typeof packageValue !== 'number' ||
      !Number.isFinite(packageValue) ||
      Math.abs(packageValue - total) > 0.0000001)
  )
    throw new Error('Monthly package must equal the fixed earning components total.');
  return { amounts, package: total };
}
