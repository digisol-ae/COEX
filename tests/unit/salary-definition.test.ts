import { expect, it } from 'vitest';
import { buildSalaryDefinition } from '@/modules/payroll/salary-definition';
import { resolveComponents } from '@coex/shared/payroll/engine';

const definition = {
  employeeId: '012345678901234567890123',
  expectedAssignmentId: '',
  effectiveFrom: '2026-12-01',
  package: 10000,
  reason: 'Initial salary',
  parts: [
    { code: 'BEHAVIOUR', name: 'Behaviour allowance', type: 'earning', mode: 'fixed', value: 500 },
    {
      code: 'PUNCTUALITY',
      name: 'Punctuality allowance',
      type: 'earning',
      mode: 'percent',
      value: 5,
    },
  ],
};
it('includes fixed and percentage allowances within the agreed salary', () => {
  const { input, components, amounts } = buildSalaryDefinition(definition);
  const resolved = resolveComponents(components, amounts, input.package);
  expect(resolved.get('BASIC')).toBe(900000);
  expect(resolved.get('BEHAVIOUR')).toBe(50000);
  expect(resolved.get('PUNCTUALITY')).toBe(50000);
  expect([...resolved.values()].reduce((s, n) => s + n, 0)).toBe(1000000);
});
it('supports custom components and cent rounding without increasing the package', () => {
  const { input, components, amounts } = buildSalaryDefinition({
    ...definition,
    package: 100.01,
    parts: [{ code: 'CUSTOM', name: 'Mobile', mode: 'percent', value: 2 }],
  });
  const resolved = resolveComponents(components, amounts, input.package);
  expect(resolved.get('CUSTOM')).toBe(200);
  expect(resolved.get('BASIC')).toBe(9801);
});
it('rejects duplicate components, unsafe values and a negative basic salary', () => {
  expect(() =>
    buildSalaryDefinition({ ...definition, parts: [...definition.parts, definition.parts[0]] }),
  ).toThrow('unique');
  expect(() =>
    buildSalaryDefinition({
      ...definition,
      parts: [{ ...definition.parts[0], name: 'Basic salary' }],
    }),
  ).toThrow('unique');
  for (const value of [-1, NaN, Infinity, 0.001, 10001])
    expect(() =>
      buildSalaryDefinition({ ...definition, parts: [{ ...definition.parts[0], value }] }),
    ).toThrow();
  expect(() =>
    buildSalaryDefinition({
      ...definition,
      parts: [{ ...definition.parts[0], mode: 'percent', value: 101 }],
    }),
  ).toThrow();
});
