import { expect, it } from 'vitest';
import { payrollManagementLinks } from '@/modules/payroll/navigation';
import { visibleGroups } from '@/components/navigation/navigation';

it('hides all payroll administration on My Pay even for an authorized payroll administrator', () => {
  expect(payrollManagementLinks('/payroll/my-pay', true)).toEqual([]);
  expect(payrollManagementLinks('/payroll/my-pay/history', true)).toEqual([]);
});
it('keeps payroll management available in its separate context for authorized users', () => {
  expect(payrollManagementLinks('/payroll/runs', true).map(([path]) => path)).toContain('runs');
  expect(payrollManagementLinks('/payroll', false)).toEqual([]);
});
it('places My Pay in Payroll while My Work contains only personal work screens', () => {
  const groups = visibleGroups(['payroll.read.own']);
  expect(groups.find((group) => group.id === 'payroll')?.items.map((item) => item.href)).toEqual([
    '/payroll/my-pay',
  ]);
  expect(groups.some((group) => group.id === 'my-work')).toBe(false);
  expect(groups.find((group) => group.id === 'approvals')).toBeDefined();
});
