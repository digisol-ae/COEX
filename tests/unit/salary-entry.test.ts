import { describe, expect, it } from 'vitest';
import { DEFAULT_STRUCTURE } from '@coex/shared/payroll/index';
import {
  salaryStructureComponents,
  fixedSalaryAssignment,
  isFixedSalary,
} from '@/modules/payroll/salary-entry';
const base = DEFAULT_STRUCTURE('test').components;
const fixed = salaryStructureComponents(base, 'fixed', []);
describe('exact fixed salary entry', () => {
  it('preserves names and ledgers while selecting employee-specific fixed components', () => {
    expect(isFixedSalary(fixed)).toBe(true);
    expect(fixed.map((c) => c.name)).toEqual(base.map((c) => c.name));
    expect(fixed.map((c) => c.glAccount)).toEqual(base.map((c) => c.glAccount));
    expect(isFixedSalary(base)).toBe(false);
  });
  it('preserves the original 6500 package and exact component amounts without percentage rounding', () => {
    const result = fixedSalaryAssignment(fixed, {
      BASIC: 3500,
      ACCOM: 1000,
      TRANS: 1000,
      FOOD: 1000,
    });
    expect(result.package).toBe(6500);
    expect(result.amounts).toMatchObject({
      BASIC: 3500,
      ACCOM: 1000,
      TRANS: 1000,
      FOOD: 1000,
      MEDICAL: 0,
    });
  });
  it('totals integer minor units rather than summing binary fractions', () => {
    expect(fixedSalaryAssignment(fixed, { BASIC: 0.1, FOOD: 0.2 }).package).toBe(0.3);
  });
  it.each([-1, Infinity, NaN, 0.001, '3500'])(
    'rejects invalid or overprecise salary input %s',
    (amount) => {
      expect(() => fixedSalaryAssignment(fixed, { BASIC: amount })).toThrow();
    },
  );
  it('rejects unknown component codes and a contradictory stated total', () => {
    expect(() => fixedSalaryAssignment(fixed, { UNKNOWN: 10 })).toThrow('Unknown');
    expect(() => fixedSalaryAssignment(fixed, { BASIC: 3500 }, 6500)).toThrow('must equal');
  });
  it('keeps existing percentage calculations and the balance component unchanged', () => {
    const percentage = salaryStructureComponents(base, 'package', [60, 25, 7, 3, 2, 1]);
    expect(percentage).toEqual(base);
    expect(() => salaryStructureComponents(base, 'invalid', [])).toThrow();
    expect(() => fixedSalaryAssignment(base, { BASIC: 10 })).toThrow('fixed-amount');
  });
});
