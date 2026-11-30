import { beforeAll, beforeEach, afterAll, describe, expect, it } from 'vitest';
import { connectForTests, clearDatabase, disconnectFromTests } from '../setup';
import { TenantModel } from '@coex/shared/core/models/tenant.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import { DEFAULT_STRUCTURE, type SalaryComponent } from '@coex/shared/payroll/index';
import { runWithContext, type RequestContext } from '@/lib/tenant-context';
import { salaryStructureComponents } from '@/modules/payroll/salary-entry';
import * as payroll from '@/modules/payroll/services/payroll.service';
let owner: RequestContext, hr: RequestContext;
let employeeId: string, structureId: string;
const within = <T>(actor: RequestContext, work: () => T) => runWithContext(actor, work);
const amounts = { BASIC: 3500, ACCOM: 1000, FOOD: 1000, TRANS: 1000 };
beforeAll(() => connectForTests('fixed_salary'));
afterAll(disconnectFromTests);
beforeEach(async () => {
  await clearDatabase();
  const tenant = await TenantModel.create({
    name: 'DigiSol Fixed Salary Test',
    slug: 'fixed-salary-test',
  });
  const actor = await UserModel.create({
    tenantId: tenant._id,
    name: 'Owner',
    email: 'owner@example.test',
    role: 'platform_admin',
  });
  const staff = await UserModel.create({
    tenantId: tenant._id,
    name: 'HR',
    email: 'hr@example.test',
    role: 'agent',
  });
  const approver = await UserModel.create({
    tenantId: tenant._id,
    name: 'Checker',
    email: 'checker@example.test',
    role: 'agent',
  });
  owner = { tenantId: tenant._id, userId: actor._id, isPlatformAdmin: true };
  hr = { tenantId: tenant._id, userId: staff._id, isPlatformAdmin: false };
  await within(owner, () =>
    payroll.initializePayroll({
      hrIds: [String(staff._id)],
      approverIds: [String(approver._id)],
      accountsIds: [],
    }),
  );
  structureId = await within(hr, () =>
    payroll.savePayroll('structure', {
      name: 'Fixed components',
      status: 'published',
      components: salaryStructureComponents(
        DEFAULT_STRUCTURE(String(tenant._id)).components,
        'fixed',
        [],
      ),
    }),
  );
  employeeId = await within(hr, () =>
    payroll.savePayroll('employee', {
      code: 'FIX-001',
      name: 'Example Employee',
      joinDate: '2024-01-01',
      currency: 'AED',
      payment: { method: 'bank' },
    }),
  );
});
const assign = (raw = {}) =>
  within(hr, () =>
    payroll.savePayroll('assignment', {
      employeeId,
      structureId,
      effectiveFrom: '2026-11-01',
      reason: 'Confirmed fixed salary',
      amounts,
      ...raw,
    }),
  );
describe('fixed salary persistence and calculation', () => {
  it('stores the exact fixed amounts and derived gross package, and calculates all 30 November days', async () => {
    await assign();
    const history = await within(hr, () => payroll.listPayroll('assignment'));
    expect(history[0].package).toBe(6500);
    const runId = await within(hr, () => payroll.createRun('2026-11', 'AED'));
    await within(hr, () => payroll.changeRun(runId, 'calculate'));
    const run = (
      await within(hr, () => payroll.listPayroll('run'))
    )[0] as unknown as payroll.RunData;
    expect(run.payslips[0].gross).toBe(6500);
    expect(run.payslips[0].net).toBe(6500);
    expect(run.payslips[0].totalDeductions).toBe(0);
    expect(run.payslips[0].lines.find((e) => e.code === 'BASIC')?.amount).toBe(3500);
    expect(run.payslips[0].lines.find((e) => e.code === 'ACCOM')?.amount).toBe(1000);
  });
  it('rejects mismatched totals, negatives, excess decimal places and unsupported component codes without creating history', async () => {
    for (const extra of [
      { package: 6501 },
      { amounts: { BASIC: -1 } },
      { amounts: { BASIC: 1.001 } },
      { amounts: { HIDDEN: 500 } },
    ])
      await expect(assign(extra)).rejects.toThrow();
    expect(await within(hr, () => payroll.listPayroll('assignment'))).toEqual([]);
  });
  it('continues to calculate a standard 19600 percentage package exactly', async () => {
    const structures = await within(hr, () => payroll.listPayroll('structure'));
    const standard = structures.find((s) =>
      (s.components as SalaryComponent[]).some((c) => c.calc.kind === 'package_percent'),
    )!;
    await assign({ structureId: standard.id, package: 19600, amounts: {} });
    const runId = await within(hr, () => payroll.createRun('2026-11', 'AED'));
    await within(hr, () => payroll.changeRun(runId, 'calculate'));
    const run = (
      await within(hr, () => payroll.listPayroll('run'))
    )[0] as unknown as payroll.RunData;
    expect(run.payslips[0].gross).toBe(19600);
    expect(run.payslips[0].net).toBe(19600);
    expect(run.payslips[0].lines.find((e) => e.code === 'BASIC')?.amount).toBe(11760);
  });
  it('preserves published structures and immutable assignment history', async () => {
    await assign();
    const row = (await within(hr, () => payroll.listPayroll('assignment')))[0];
    await expect(
      within(hr, () =>
        payroll.savePayroll(
          'assignment',
          { ...row, amounts: { BASIC: 7000 } },
          Number(row.version),
        ),
      ),
    ).rejects.toThrow('immutable');
    const structure = (await within(hr, () => payroll.listPayroll('structure'))).find(
      (s) => s.id === structureId,
    )!;
    await expect(
      within(hr, () =>
        payroll.savePayroll(
          'structure',
          { ...structure, name: 'Changed' },
          Number(structure.version),
        ),
      ),
    ).rejects.toThrow('new structure version');
  });
});
