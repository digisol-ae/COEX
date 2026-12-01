import type { Routing } from '@/modules/payroll/services/approval-policy.service';
import { beforeAll, beforeEach, afterAll, it, expect } from 'vitest';
import { Types } from 'mongoose';
import { connectForTests, clearDatabase, disconnectFromTests } from '../setup';
import { TenantModel } from '@coex/shared/core/models/tenant.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import { ContractModel } from '@coex/shared/crm/models/contract.model';
import { AuditLogModel } from '@coex/shared/core/models/audit-log.model';
import { PAYROLL_MODELS } from '@coex/shared/payroll/models/record.model';
import { runWithContext } from '@/lib/tenant-context';
import { permissionsFor } from '@coex/shared/core/permissions';
import { updateUserAccess } from '@/modules/core/services/user.service';
import * as payroll from '@/modules/payroll/services/payroll.service';
import { payslipPdf } from '@/modules/payroll/services/files.service';
import { PDFDocument } from 'pdf-lib';
import { payrollTemplate } from '@/modules/payroll/workbook';
import ExcelJS from 'exceljs';

const tenantId = new Types.ObjectId(),
  otherTenant = new Types.ObjectId();
const ids = {
  owner: new Types.ObjectId(),
  hr: new Types.ObjectId(),
  checker: new Types.ObjectId(),
  accounts: new Types.ObjectId(),
  employee: new Types.ObjectId(),
  cover: new Types.ObjectId(),
  replacement: new Types.ObjectId(),
  tenantAdmin: new Types.ObjectId(),
};
type Actor = keyof typeof ids;
const within = <T>(actor: Actor, fn: () => T, tenant = tenantId) =>
  runWithContext({ tenantId: tenant, userId: ids[actor], isPlatformAdmin: actor === 'owner' }, fn);
let employeeId: string, structureId: string;
beforeAll(() => connectForTests('payroll'));
afterAll(disconnectFromTests);
beforeEach(async () => {
  await clearDatabase();
  await TenantModel.create([
    { _id: tenantId, name: 'DigiSol', slug: 'digisol' },
    { _id: otherTenant, name: 'Other company', slug: 'other-company', modules: { payroll: true } },
  ]);
  for (const [actor, _id] of Object.entries(ids))
    await UserModel.create({
      _id,
      tenantId,
      name: actor,
      email: `${actor}@example.test`,
      role:
        actor === 'owner' ? 'platform_admin' : actor === 'tenantAdmin' ? 'tenant_admin' : 'agent',
      status: 'active',
    });
  await within('owner', () =>
    payroll.initializePayroll({
      hrIds: [String(ids.hr)],
      approverIds: [String(ids.checker)],
      accountsIds: [String(ids.accounts)],
    }),
  );
  const structure = (await within('hr', () => payroll.listPayroll('structure')))[0];
  structureId = String(structure.id);
  employeeId = await within('hr', () =>
    payroll.savePayroll('employee', {
      code: 'E-001',
      name: 'Payroll Test Employee',
      userId: String(ids.employee),
      email: 'employee@example.test',
      joinDate: '2026-11-01',
      currency: 'AED',
      payment: { method: 'bank', iban: 'AE00TEST001', accountTitle: 'Payroll Test Employee' },
    }),
  );
  await within('hr', () =>
    payroll.savePayroll('assignment', {
      employeeId,
      structureId,
      effectiveFrom: '2026-11-01',
      package: 3000,
      reason: 'Opening salary assignment',
    }),
  );
});
const create = () => within('hr', () => payroll.createRun('2026-11', 'AED'));
it('saves a salary and custom breakup atomically, preserves history and rejects stale or unauthorized changes', async () => {
  const previous = (await within('hr', () => payroll.listPayroll('assignment')))[0];
  const definition = {
    employeeId,
    expectedAssignmentId: String(previous.id),
    effectiveFrom: '2026-12-01',
    package: 4000,
    reason: 'Agreed salary revision',
    parts: [
      { code: 'BEHAVIOUR', name: 'Behaviour allowance', mode: 'percent', value: 5 },
      { code: 'PUNCTUALITY', name: 'Punctuality allowance', mode: 'fixed', value: 200 },
    ],
  };
  await expect(within('employee', () => payroll.defineEmployeeSalary(definition))).rejects.toThrow(
    'denied',
  );
  await expect(
    within('hr', () => payroll.defineEmployeeSalary({ ...definition, package: 1 })),
  ).rejects.toThrow();
  expect(await within('hr', () => payroll.listPayroll('assignment'))).toHaveLength(1);
  await within('hr', () => payroll.defineEmployeeSalary(definition));
  const assignments = await within('hr', () => payroll.listPayroll('assignment'));
  expect(assignments).toHaveLength(2);
  expect(assignments.find((a) => a.id === previous.id)?.package).toBe(3000);
  await expect(within('hr', () => payroll.defineEmployeeSalary(definition))).rejects.toThrow(
    'changed',
  );
  const current = assignments.find((a) => a.id !== previous.id)!;
  await expect(
    within('hr', () =>
      payroll.defineEmployeeSalary({ ...definition, expectedAssignmentId: String(current.id) }),
    ),
  ).rejects.toThrow('after');
  const runId = await within('hr', () => payroll.createRun('2026-12', 'AED'));
  await within('hr', () => payroll.changeRun(runId, 'calculate'));
  const run = (await within('hr', () => payroll.listPayroll('run'))).find(
    (r) => r.id === runId,
  ) as unknown as payroll.RunData;
  expect(run.payslips[0].gross).toBe(4000);
  expect(run.payslips[0].lines.find((l) => l.code === 'BASIC')?.amount).toBe(3600);
  expect(run.payslips[0].lines.find((l) => l.code === 'BEHAVIOUR')?.amount).toBe(200);
});
async function approve(runId: string) {
  await within('hr', () => payroll.changeRun(runId, 'calculate'));
  await within('checker', () => payroll.changeRun(runId, 'approve'));
}

it('denies salary reads to ordinary staff, tenant admins, disabled tenants and forged tenant actors', async () => {
  await expect(within('employee', () => payroll.listPayroll('employee'))).rejects.toThrow('denied');
  await expect(within('tenantAdmin', () => payroll.listPayroll('employee'))).rejects.toThrow(
    'denied',
  );
  await expect(within('hr', () => payroll.listPayroll('employee'), otherTenant)).rejects.toThrow(
    'denied',
  );
  await TenantModel.updateOne({ _id: tenantId }, { $set: { 'modules.payroll': false } });
  await expect(within('owner', () => payroll.listPayroll('employee'))).rejects.toThrow(
    'not available',
  );
});
it('prevents tenant administrators granting themselves salary access', async () => {
  await expect(
    within('tenantAdmin', () =>
      updateUserAccess(String(ids.tenantAdmin), { grants: ['payroll.manage'], denials: [] }),
    ),
  ).rejects.toThrow();
  expect(permissionsFor({ role: 'tenant_admin' }).has('payroll.read.all')).toBe(false);
});
it('stores all salary amounts as explicit minor units and preserves immutable salary history', async () => {
  const row = await PAYROLL_MODELS.assignment.findOne({ tenantId, employeeId });
  expect(row?.data.packageMinorUnits).toBe(300000);
  expect(row?.data.package).toBeUndefined();
  await expect(
    within('hr', () =>
      payroll.savePayroll(
        'assignment',
        {
          id: String(row?._id),
          employeeId,
          structureId,
          effectiveFrom: '2026-11-01',
          package: 9999,
          reason: 'Overwriting history',
        },
        row?.version,
      ),
    ),
  ).rejects.toThrow('immutable');
});
it('requires a separate named approver, prevents approved edits and keeps bank snapshots stable', async () => {
  const runId = await create();
  await within('owner', () => payroll.changeRun(runId, 'calculate'));
  await expect(within('owner', () => payroll.changeRun(runId, 'approve'))).rejects.toThrow(
    'Preparer',
  );
  await within('checker', () => payroll.changeRun(runId, 'approve'));
  await expect(
    within('hr', () => payroll.saveRunInput(runId, employeeId, { employeeId, overtimeHours: 50 })),
  ).rejects.toThrow('cannot be edited');
  const employee = (await within('hr', () => payroll.listPayroll('employee')))[0];
  await within('hr', () =>
    payroll.savePayroll(
      'employee',
      { ...employee, payment: { method: 'bank', iban: 'AE00CHANGED' } },
      Number(employee.version),
    ),
  );
  const bank = await within('accounts', () => payroll.exportRun(runId, 'bank'));
  expect(bank).toContain('AE00TEST001');
  expect(bank).not.toContain('AE00CHANGED');
  await expect(within('accounts', () => payroll.exportRun(runId, 'journal'))).rejects.toThrow(
    'pending',
  );
});
it('caps loan recovery and applies paid effects exactly once under concurrent retries', async () => {
  const loanId = await within('hr', () =>
    payroll.savePayroll('loan', {
      employeeId,
      kind: 'loan',
      principal: 4000,
      installments: 1,
      startPeriod: '2026-11',
    }),
  );
  await within('hr', () => payroll.decideRequest('loan', loanId, true));
  const runId = await create();
  await approve(runId);
  await Promise.all([
    within('accounts', () => payroll.changeRun(runId, 'mark_paid', { paymentRef: 'BANK-001' })),
    within('accounts', () => payroll.changeRun(runId, 'mark_paid', { paymentRef: 'BANK-001' })),
  ]);
  const loan = await PAYROLL_MODELS.loan.findById(loanId);
  expect(loan?.data.recoveredMinorUnits).toBe(150000);
  const paid = await PAYROLL_MODELS.run.findById(runId);
  expect(paid?.status).toBe('paid');
  const run = payroll.recordData(paid!) as payroll.RunData;
  expect(run.payslips[0].net).toBe(1500);
  expect(run.events.filter((e) => e.action === 'mark_paid')).toHaveLength(1);
  await within('accounts', () => payroll.changeRun(runId, 'lock'));
  await expect(within('hr', () => payroll.changeRun(runId, 'calculate'))).rejects.toThrow('Cannot');
});
it('rolls back loan recovery and run payment if reimbursement eligibility changed', async () => {
  const loanId = await within('hr', () =>
    payroll.savePayroll('loan', {
      employeeId,
      kind: 'advance',
      principal: 1000,
      installments: 10,
      startPeriod: '2026-11',
    }),
  );
  await within('hr', () => payroll.decideRequest('loan', loanId, true));
  const expenseId = await within('employee', () =>
    payroll.savePayroll('reimbursement', {
      self: true,
      category: 'Travel',
      amount: 50,
      date: '2026-11-10',
    }),
  );
  await within('hr', () => payroll.decideRequest('reimbursement', expenseId, true, '2026-11'));
  const runId = await create();
  await approve(runId);
  await PAYROLL_MODELS.reimbursement.updateOne(
    { _id: expenseId },
    { $set: { status: 'paid', 'data.status': 'paid' } },
  );
  await expect(
    within('accounts', () => payroll.changeRun(runId, 'mark_paid', { paymentRef: 'BANK-FAIL' })),
  ).rejects.toThrow('Reimbursement');
  expect((await PAYROLL_MODELS.loan.findById(loanId))?.data.recoveredMinorUnits).toBe(0);
  expect((await PAYROLL_MODELS.run.findById(runId))?.status).toBe('approved');
});
it('projects own paid payslips only and does not expose bank snapshots, inputs or other employees', async () => {
  const runId = await create();
  await approve(runId);
  expect(await within('employee', () => payroll.listPayroll('run', true))).toEqual([]);
  await within('accounts', () => payroll.changeRun(runId, 'mark_paid', { paymentRef: 'BANK-OWN' }));
  const rows = await within('employee', () => payroll.listPayroll('run', true));
  expect(rows).toHaveLength(1);
  expect(rows[0]).not.toHaveProperty('employeeSnapshots');
  expect(rows[0]).not.toHaveProperty('inputs');
  expect(JSON.stringify(rows)).not.toContain('AE00TEST001');
  const pdf = await within('employee', () => payslipPdf(runId, employeeId, true));
  expect((await PDFDocument.load(pdf)).getPageCount()).toBe(1);
  const bank = await within('employee', () => payslipPdf(runId, employeeId, true, true));
  expect((await PDFDocument.load(bank)).getPageCount()).toBe(1);
  await expect(
    within('employee', () => payslipPdf(runId, new Types.ObjectId().toString(), true)),
  ).rejects.toThrow('not found');
});
it('prevents forged self-service employee IDs, approval status and salary identity reassignment', async () => {
  const request = await within('employee', () =>
    payroll.savePayroll('loan', {
      self: true,
      employeeId: new Types.ObjectId().toString(),
      status: 'active',
      recovered: 500,
      principal: 1000,
      installments: 5,
      startPeriod: '2026-11',
      kind: 'loan',
    }),
  );
  const row = await PAYROLL_MODELS.loan.findById(request);
  expect(row?.employeeId).toBe(employeeId);
  expect(row?.status).toBe('requested');
  expect(row?.data.recoveredMinorUnits).toBe(0);
  const employee = (await within('hr', () => payroll.listPayroll('employee')))[0];
  await expect(
    within('hr', () =>
      payroll.savePayroll(
        'employee',
        { ...employee, userId: String(ids.hr) },
        Number(employee.version),
      ),
    ),
  ).rejects.toThrow('cannot be reassigned');
});
it('invalidates approvals after edits and blocks unapproved over-limit items', async () => {
  const runId = await create();
  await within('hr', () =>
    payroll.addItem(runId, employeeId, { categoryCode: 'APPRECIATION', amount: 1200 }),
  );
  await within('hr', () => payroll.changeRun(runId, 'calculate'));
  await expect(within('checker', () => payroll.changeRun(runId, 'approve'))).rejects.toThrow(
    'need approval',
  );
  await within('checker', () => payroll.approveItem(runId, employeeId, 0));
  await approve(runId);
  const general = await AuditLogModel.find({ entityType: 'Payroll' }).lean();
  expect(JSON.stringify(general)).not.toContain('300000');
  expect(await PAYROLL_MODELS.change.countDocuments()).toBeGreaterThan(0);
});
it('applies recurring items once per month and retains per-run reasoned overrides', async () => {
  await within('hr', () =>
    payroll.savePayroll('recurringItem', {
      employeeId,
      categoryCode: 'APPRECIATION',
      amount: 100,
      startPeriod: '2026-11',
      endPeriod: '2026-12',
      active: true,
      note: 'Monthly recognition',
    }),
  );
  const runId = await create();
  await within('hr', () => payroll.changeRun(runId, 'calculate'));
  await within('hr', () => payroll.changeRun(runId, 'calculate'));
  const run = payroll.recordData((await PAYROLL_MODELS.run.findById(runId))!) as payroll.RunData;
  expect(run.payslips[0].gross).toBe(3100);
  expect(run.inputs[0].adjustments).toHaveLength(1);
  await within('hr', () =>
    payroll.addItem(runId, employeeId, {
      categoryCode: 'APPRECIATION',
      index: 0,
      amount: 150,
      overrideReason: 'Additional recognition this month',
    }),
  );
  await within('hr', () => payroll.changeRun(runId, 'calculate'));
  const changed = payroll.recordData(
    (await PAYROLL_MODELS.run.findById(runId))!,
  ) as payroll.RunData;
  expect(changed.payslips[0].gross).toBe(3150);
});
it('caps partial-payment commissions at recurring term value excluding setup, without duplicate accruals', async () => {
  const contract = await ContractModel.create({
    tenantId,
    number: 'C-TEST',
    organisationId: new Types.ObjectId(),
    title: 'Test recurring contract',
    startDate: '2026-11-01',
    endDate: '2027-10-31',
    billingFrequency: 'monthly',
    valueMinorUnits: 100000,
    setupFeeMinorUnits: 900000,
    currency: 'AED',
    status: 'active',
    salesOwnerId: ids.employee,
    commissionSignedAt: new Date('2026-11-01'),
  });
  await within('hr', () =>
    payroll.savePayroll('commissionPlan', {
      employeeId,
      userId: String(ids.employee),
      rate: 10,
      effectiveFrom: '2026-01-01',
      active: true,
    }),
  );
  await within('accounts', () =>
    payroll.recordContractPayment({
      contractId: String(contract._id),
      amount: 6000,
      currency: 'AED',
      receivedAt: '2026-11-10',
      reference: 'PART-1',
    }),
  );
  await within('accounts', () =>
    payroll.recordContractPayment({
      contractId: String(contract._id),
      amount: 9000,
      currency: 'AED',
      receivedAt: '2026-11-15',
      reference: 'PART-2',
    }),
  );
  const runId = await create();
  await within('hr', () => payroll.changeRun(runId, 'calculate'));
  await within('hr', () => payroll.changeRun(runId, 'calculate'));
  expect(await PAYROLL_MODELS.accrual.countDocuments()).toBe(2);
  const run = payroll.recordData((await PAYROLL_MODELS.run.findById(runId))!) as payroll.RunData;
  expect(run.inputs[0].adjustments[0].amount).toBe(1200);
  await within('checker', () => payroll.approveItem(runId, employeeId, 0));
  await approve(runId);
  await within('accounts', () =>
    payroll.changeRun(runId, 'mark_paid', { paymentRef: 'COMMISSION-PAID' }),
  );
  expect(await PAYROLL_MODELS.accrual.countDocuments({ status: 'paid' })).toBe(2);
  await ContractModel.updateOne(
    { _id: contract._id },
    { $set: { status: 'cancelled', cancelledAt: new Date('2026-12-02') } },
  );
  const next = await within('hr', () => payroll.createRun('2026-12', 'AED'));
  await within('hr', () =>
    payroll.confirmClawback(
      next,
      String(contract._id),
      employeeId,
      'Cancelled within the clawback window',
    ),
  );
  await within('checker', () => payroll.approveItem(next, employeeId, 0));
  await approve(next);
  await within('accounts', () =>
    payroll.changeRun(next, 'mark_paid', { paymentRef: 'CLAWBACK-PAID' }),
  );
  expect(await PAYROLL_MODELS.accrual.countDocuments({ status: 'clawed_back' })).toBe(2);
});
it('validates Excel before writes, imports atomically and is idempotent on retry', async () => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await payrollTemplate()) as unknown as Parameters<typeof wb.xlsx.load>[0]);
  wb.getWorksheet('Employees')!.addRow([
    'E-NEW',
    'Imported employee',
    '',
    '2026-11-01',
    'AED',
    '',
    '',
    '',
    '',
    '',
  ]);
  wb.getWorksheet('Assignments')!.addRow([
    'E-NEW',
    'Standard (package split)',
    '2026-11-01',
    2000,
    'Opening salary',
  ]);
  const bytes = Buffer.from(await wb.xlsx.writeBuffer());
  const preview = await within('hr', () => payroll.importPayroll(bytes));
  expect(preview.records).toBe(2);
  expect(await PAYROLL_MODELS.employee.countDocuments()).toBe(1);
  await within('hr', () => payroll.importPayroll(bytes, true));
  expect(await PAYROLL_MODELS.employee.countDocuments()).toBe(2);
  const repeat = await within('hr', () => payroll.importPayroll(bytes, true));
  expect(repeat.records).toBe(0);
  wb.getWorksheet('Loans')!.addRow(['bad', 'MISSING', 'loan', 100, 0, 1, '2026-11']);
  const bad = Buffer.from(await wb.xlsx.writeBuffer());
  await expect(within('hr', () => payroll.importPayroll(bad, true))).rejects.toThrow(
    'Employee code',
  );
  expect(await PAYROLL_MODELS.loan.countDocuments()).toBe(0);
});
it('requires recalculation if payroll inputs change after calculation', async () => {
  const runId = await create();
  await within('hr', () => payroll.changeRun(runId, 'calculate'));
  await within('employee', () =>
    payroll.savePayroll('reimbursement', {
      self: true,
      category: 'Travel',
      amount: 25,
      date: '2026-11-10',
    }),
  );
  await expect(within('checker', () => payroll.changeRun(runId, 'approve'))).rejects.toThrow(
    'Recalculate',
  );
  await approve(runId);
});
it('carries held commissions and approved expenses to the next eligible run', async () => {
  const contract = await ContractModel.create({
    tenantId,
    number: 'C-HOLD',
    organisationId: new Types.ObjectId(),
    title: 'Hold test',
    startDate: '2026-11-01',
    endDate: '2027-10-31',
    billingFrequency: 'monthly',
    valueMinorUnits: 100000,
    currency: 'AED',
    status: 'active',
    salesOwnerId: ids.employee,
    commissionSignedAt: new Date('2026-11-01'),
  });
  await within('hr', () =>
    payroll.savePayroll('commissionPlan', {
      employeeId,
      userId: String(ids.employee),
      rate: 10,
      effectiveFrom: '2026-01-01',
      active: true,
    }),
  );
  await within('accounts', () =>
    payroll.recordContractPayment({
      contractId: String(contract._id),
      amount: 1000,
      currency: 'AED',
      receivedAt: '2026-11-10',
      reference: 'HELD-RECEIPT',
    }),
  );
  const expense = await within('employee', () =>
    payroll.savePayroll('reimbursement', {
      self: true,
      category: 'Travel',
      amount: 50,
      date: '2026-11-10',
    }),
  );
  await within('hr', () => payroll.decideRequest('reimbursement', expense, true, '2026-11'));
  const held = await create();
  await within('hr', () => payroll.saveRunInput(held, employeeId, { employeeId, hold: true }));
  await approve(held);
  await within('accounts', () =>
    payroll.changeRun(held, 'mark_paid', { paymentRef: 'HOLD-NO-PAYMENT' }),
  );
  expect((await PAYROLL_MODELS.accrual.findOne())?.data.runId).toBeUndefined();
  expect((await PAYROLL_MODELS.reimbursement.findById(expense))?.status).toBe('approved');
  const next = await within('hr', () => payroll.createRun('2026-12', 'AED'));
  await approve(next);
  const run = payroll.recordData((await PAYROLL_MODELS.run.findById(next))!) as payroll.RunData;
  expect(run.payslips[0].net).toBe(3150);
  await within('accounts', () =>
    payroll.changeRun(next, 'mark_paid', { paymentRef: 'HELD-CATCHUP' }),
  );
  expect((await PAYROLL_MODELS.reimbursement.findById(expense))?.status).toBe('paid');
  expect(await PAYROLL_MODELS.accrual.countDocuments({ status: 'paid' })).toBe(1);
});
it('tracks actual commission paid after a zero override, so clawback cannot deduct unpaid commission', async () => {
  const contract = await ContractModel.create({
    tenantId,
    number: 'C-ZERO',
    organisationId: new Types.ObjectId(),
    title: 'Zero override',
    startDate: '2026-11-01',
    endDate: '2027-10-31',
    billingFrequency: 'monthly',
    valueMinorUnits: 100000,
    currency: 'AED',
    status: 'active',
    salesOwnerId: ids.employee,
    commissionSignedAt: new Date('2026-11-01'),
  });
  await within('hr', () =>
    payroll.savePayroll('commissionPlan', {
      employeeId,
      userId: String(ids.employee),
      rate: 10,
      effectiveFrom: '2026-01-01',
      active: true,
    }),
  );
  await within('accounts', () =>
    payroll.recordContractPayment({
      contractId: String(contract._id),
      amount: 1000,
      currency: 'AED',
      receivedAt: '2026-11-10',
      reference: 'ZERO-RECEIPT',
    }),
  );
  const runId = await create();
  await within('hr', () => payroll.changeRun(runId, 'calculate'));
  await within('hr', () =>
    payroll.addItem(runId, employeeId, {
      categoryCode: 'COMMISSION',
      index: 0,
      amount: 0,
      overrideReason: 'Commission waived after HR review',
    }),
  );
  await approve(runId);
  await within('accounts', () =>
    payroll.changeRun(runId, 'mark_paid', { paymentRef: 'ZERO-COMMISSION' }),
  );
  expect((await PAYROLL_MODELS.accrual.findOne())?.data.paidAmountMinorUnits).toBe(0);
  await ContractModel.updateOne(
    { _id: contract._id },
    { $set: { status: 'cancelled', cancelledAt: new Date('2026-12-02') } },
  );
  expect(await within('hr', () => payroll.clawbacks('2026-12'))).toEqual([]);
});
it('blocks implicit currency conversion in automatic commission and honors plan deactivation', async () => {
  const user = await UserModel.create({
    tenantId,
    name: 'PKR salesperson',
    email: 'pkr-sales@example.test',
    role: 'agent',
  });
  const pkrEmployee = await within('hr', () =>
    payroll.savePayroll('employee', {
      code: 'PKR-001',
      name: 'PKR salesperson',
      userId: String(user._id),
      joinDate: '2026-11-01',
      currency: 'PKR',
      payment: { method: 'cash' },
    }),
  );
  await within('hr', () =>
    payroll.savePayroll('assignment', {
      employeeId: pkrEmployee,
      structureId,
      effectiveFrom: '2026-11-01',
      package: 20000,
      reason: 'PKR opening salary',
    }),
  );
  const planId = await within('hr', () =>
    payroll.savePayroll('commissionPlan', {
      employeeId: pkrEmployee,
      userId: String(user._id),
      rate: 10,
      effectiveFrom: '2026-01-01',
      active: true,
    }),
  );
  const settings = (await within('owner', () => payroll.listPayroll('settings')))[0];
  await within('owner', () =>
    payroll.savePayroll(
      'settings',
      { ...settings, approvalLimits: { AED: 1000, PKR: 5000 } },
      Number(settings.version),
    ),
  );
  const contract = await ContractModel.create({
    tenantId,
    number: 'C-FX',
    organisationId: new Types.ObjectId(),
    title: 'AED sale',
    startDate: '2026-11-01',
    endDate: '2027-10-31',
    billingFrequency: 'yearly',
    valueMinorUnits: 100000,
    currency: 'AED',
    status: 'active',
    salesOwnerId: user._id,
    commissionSignedAt: new Date('2026-11-01'),
  });
  await within('accounts', () =>
    payroll.recordContractPayment({
      contractId: String(contract._id),
      amount: 1000,
      currency: 'AED',
      receivedAt: '2026-11-10',
      reference: 'FX-NO-CONVERSION',
    }),
  );
  const runId = await within('hr', () => payroll.createRun('2026-11', 'PKR'));
  await expect(within('hr', () => payroll.changeRun(runId, 'calculate'))).rejects.toThrow(
    'matching currencies',
  );
  expect(await PAYROLL_MODELS.accrual.countDocuments()).toBe(0);
  const plan = (await within('hr', () => payroll.listPayroll('commissionPlan'))).find(
    (p) => p.id === planId,
  )!;
  await within('hr', () =>
    payroll.savePayroll('commissionPlan', { ...plan, active: false }, Number(plan.version)),
  );
  await within('hr', () => payroll.changeRun(runId, 'calculate'));
  expect(await PAYROLL_MODELS.accrual.countDocuments()).toBe(0);
});

const coverLeave = (extra: Record<string, unknown> = {}) => ({
  self: true,
  typeCode: 'ANNUAL',
  from: '2099-01-05',
  to: '2099-01-06',
  coverUserId: String(ids.cover),
  handoverNotes: 'Follow the client handover checklist and contact the work owner.',
  reason: 'Private employee reason',
  ...extra,
});
const requestLeave = (extra: Record<string, unknown> = {}) =>
  within('employee', () => payroll.savePayroll('leave', coverLeave(extra)));
const leaveRow = async (recordId: string) => {
  const row = await PAYROLL_MODELS.leave.findById(recordId);
  if (!row) throw new Error('Missing leave fixture');
  return row;
};

it('requires cover acceptance before approval and exposes only handover data to the assigned colleague', async () => {
  const request = await requestLeave();
  await expect(
    within('hr', () => payroll.decideRequest('leave', request, true, undefined, { version: 0 })),
  ).rejects.toThrow('must accept');
  const inbox = await within('cover', payroll.myLeaveCoverAssignments);
  expect(inbox).toHaveLength(1);
  expect(inbox[0].handoverNotes).toContain('checklist');
  expect(JSON.stringify(inbox)).not.toContain('Private employee reason');
  expect(Object.keys(inbox[0]).sort()).toEqual([
    'canRespond',
    'coverStatus',
    'employeeName',
    'from',
    'handoverNotes',
    'id',
    'leaveStatus',
    'overlappingCommitments',
    'responseNote',
    'to',
    'version',
  ]);
  await within('cover', () => payroll.respondToLeaveCover(request, 0, true));
  await within('hr', () =>
    payroll.decideRequest('leave', request, true, undefined, { version: 1 }),
  );
  expect((await leaveRow(request)).status).toBe('approved');
  await expect(within('cover', () => payroll.listPayroll('employee'))).rejects.toThrow('denied');
});
it('does not trust cover acceptance, exception or creator fields supplied by an employee', async () => {
  const request = await requestLeave({
    coverStatus: 'accepted',
    coverRequired: false,
    coverExceptionBy: String(ids.owner),
    coverExceptionReason: 'forged',
    createdBy: String(ids.owner),
  });
  const data = payroll.recordData(await leaveRow(request));
  expect(data.coverStatus).toBe('pending');
  expect(data.coverRequired).toBe(true);
  expect(data.createdBy).toBe(String(ids.employee));
  expect(data.coverExceptionBy).toBeUndefined();
  expect(data.coverExceptionReason).toBeUndefined();
});
it('rejects responses from another colleague or workspace and rejects self-cover', async () => {
  const request = await requestLeave();
  await expect(
    within('accounts', () => payroll.respondToLeaveCover(request, 0, true)),
  ).rejects.toThrow('changed');
  await expect(
    within('cover', () => payroll.respondToLeaveCover(request, 0, true), otherTenant),
  ).rejects.toThrow('denied');
  await expect(requestLeave({ coverUserId: String(ids.employee) })).rejects.toThrow('other than');
  await expect(requestLeave({ coverUserId: String(ids.employee).toUpperCase() })).rejects.toThrow(
    'other than',
  );
});
it('rejects suspended and other-workspace covering people', async () => {
  await UserModel.updateOne({ _id: ids.cover }, { $set: { status: 'suspended' } });
  await expect(requestLeave()).rejects.toThrow('active covering');
  const other = await UserModel.create({
    tenantId: otherTenant,
    name: 'Other',
    email: 'other-cover@example.test',
    role: 'agent',
  });
  await expect(requestLeave({ coverUserId: String(other._id) })).rejects.toThrow('active covering');
});
it('supports declined cover and replacement while invalidating the old response', async () => {
  const request = await requestLeave();
  await within('cover', () => payroll.respondToLeaveCover(request, 0, false, 'Unavailable'));
  expect(payroll.recordData(await leaveRow(request)).coverStatus).toBe('declined');
  await within('employee', () =>
    payroll.savePayroll(
      'leave',
      coverLeave({ id: request, coverUserId: String(ids.replacement) }),
      1,
    ),
  );
  await expect(
    within('cover', () => payroll.respondToLeaveCover(request, 1, true)),
  ).rejects.toThrow('changed');
  await within('replacement', () => payroll.respondToLeaveCover(request, 2, true));
  expect(payroll.recordData(await leaveRow(request)).coverName).toBe('replacement');
});
it('requires new cover acceptance and a fresh approval after material edits', async () => {
  const request = await requestLeave();
  await within('cover', () => payroll.respondToLeaveCover(request, 0, true));
  await within('employee', () =>
    payroll.savePayroll('leave', coverLeave({ id: request, to: '2099-01-07' }), 1),
  );
  const row = await leaveRow(request);
  expect(payroll.recordData(row).coverStatus).toBe('pending');
  await expect(
    within('hr', () => payroll.decideRequest('leave', request, true, undefined, { version: 1 })),
  ).rejects.toThrow('changed');
  await expect(
    within('hr', () => payroll.decideRequest('leave', request, true, undefined, { version: 2 })),
  ).rejects.toThrow('must accept');
});
it('serializes duplicate cover responses so only one decision succeeds', async () => {
  const request = await requestLeave();
  const results = await Promise.allSettled([
    within('cover', () => payroll.respondToLeaveCover(request, 0, true)),
    within('cover', () => payroll.respondToLeaveCover(request, 0, false)),
  ]);
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  expect((await leaveRow(request)).version).toBe(1);
});
it('cancels personal leave without allowing someone else to cancel or respond afterwards', async () => {
  const request = await requestLeave();
  await expect(within('cover', () => payroll.cancelLeaveRequest(request, 0))).rejects.toThrow(
    'not found',
  );
  await within('employee', () => payroll.cancelLeaveRequest(request, 0));
  expect((await leaveRow(request)).status).toBe('cancelled');
  await expect(
    within('cover', () => payroll.respondToLeaveCover(request, 0, true)),
  ).rejects.toThrow('changed');
});
it('records an explicit HR emergency exception and permits later cover arrangement and acceptance', async () => {
  const request = await requestLeave({ coverUserId: undefined, emergencyRequested: true });
  await expect(
    within('hr', () => payroll.decideRequest('leave', request, true, undefined, { version: 0 })),
  ).rejects.toThrow('exception reason');
  await within('hr', () =>
    payroll.decideRequest('leave', request, true, undefined, {
      version: 0,
      coverExceptionReason: 'Emergency absence; HR arranging cover.',
    }),
  );
  expect(payroll.recordData(await leaveRow(request)).coverExceptionBy).toBe(String(ids.hr));
  expect((await within('hr', payroll.pendingLeaveApprovals)).map((row) => row.id)).toContain(
    request,
  );
  await within('hr', () =>
    payroll.replaceLeaveCover(
      request,
      1,
      String(ids.cover),
      'Cover client follow-ups.',
      'Cover now arranged by HR.',
    ),
  );
  await within('cover', () => payroll.respondToLeaveCover(request, 2, true));
  expect((await leaveRow(request)).status).toBe('approved');
  expect((await within('hr', payroll.pendingLeaveApprovals)).map((row) => row.id)).not.toContain(
    request,
  );
});
it('does not allow HR to approve their own leave', async () => {
  await within('hr', () =>
    payroll.savePayroll('employee', {
      code: 'HR-1',
      payment: { method: 'cash' },
      name: 'HR employee',
      userId: String(ids.hr),
      joinDate: '2026-11-01',
      currency: 'AED',
    }),
  );
  const request = await within('hr', () => payroll.savePayroll('leave', coverLeave()));
  await within('cover', () => payroll.respondToLeaveCover(request, 0, true));
  await expect(
    within('hr', () => payroll.decideRequest('leave', request, true, undefined, { version: 1 })),
  ).rejects.toThrow('own leave');
});
it('checks approved leave conflicts when selecting a covering person', async () => {
  const coverEmployee = await within('hr', () =>
    payroll.savePayroll('employee', {
      code: 'COVER-1',
      payment: { method: 'cash' },
      name: 'Cover employee',
      userId: String(ids.cover),
      joinDate: '2026-11-01',
      currency: 'AED',
    }),
  );
  expect(coverEmployee).toBeTruthy();
  const absent = await within('cover', () =>
    payroll.savePayroll('leave', coverLeave({ coverUserId: String(ids.replacement) })),
  );
  await within('replacement', () => payroll.respondToLeaveCover(absent, 0, true));
  await within('hr', () => payroll.decideRequest('leave', absent, true, undefined, { version: 1 }));
  await expect(requestLeave()).rejects.toThrow('approved leave');
});

it('routes leave to a named scoped approver without granting salary or private-reason access', async () => {
  const policy = await import('@/modules/payroll/services/approval-policy.service');
  await within('owner', () =>
    policy.saveApprovalPolicy({
      kind: 'leave',
      primaryUserId: String(ids.replacement),
      backupUserId: String(ids.checker),
      enabled: true,
    }),
  );
  const request = await requestLeave();
  await within('cover', () => payroll.respondToLeaveCover(request, 0, true));
  const detail = await within('replacement', () => policy.routedRequestDetails('leave', request));
  expect(detail?.canDecide).toBe(true);
  expect(detail).not.toHaveProperty('reason');
  expect(detail).not.toHaveProperty('payment');
  await expect(within('replacement', () => payroll.listPayroll('employee'))).rejects.toThrow(
    'denied',
  );
  await expect(
    within('hr', () => payroll.decideRequest('leave', request, true, undefined, { version: 1 })),
  ).rejects.toThrow('assigned approver');
  await within('replacement', () =>
    payroll.decideRequest('leave', request, true, undefined, { version: 1 }),
  );
  expect((await leaveRow(request)).status).toBe('approved');
});
it('routes around self approval and suspended approvers', async () => {
  const policy = await import('@/modules/payroll/services/approval-policy.service');
  await within('owner', () =>
    policy.saveApprovalPolicy({
      kind: 'leave',
      primaryUserId: String(ids.employee),
      backupUserId: String(ids.replacement),
      enabled: true,
    }),
  );
  const request = await requestLeave();
  expect((payroll.recordData(await leaveRow(request)).approvalRouting as Routing).route).toBe(
    'backup',
  );
  await expect(
    within('employee', () =>
      payroll.decideRequest('leave', request, false, undefined, { version: 0 }),
    ),
  ).rejects.toThrow('own leave');
  await UserModel.updateOne({ _id: ids.replacement }, { $set: { status: 'suspended' } });
  await within('employee', () => payroll.refreshRequestRouting('leave', request, 0));
  expect((payroll.recordData(await leaveRow(request)).approvalRouting as Routing).route).toBe(
    'blocked',
  );
  expect((await within('hr', policy.assignedPayrollRequests)).map((row) => row.id)).toContain(
    request,
  );
});
it('requires explicit route refresh on policy changes and protects stale decisions', async () => {
  const policy = await import('@/modules/payroll/services/approval-policy.service');
  await within('owner', () =>
    policy.saveApprovalPolicy({
      kind: 'leave',
      primaryUserId: String(ids.replacement),
      enabled: true,
    }),
  );
  const request = await requestLeave();
  await within('cover', () => payroll.respondToLeaveCover(request, 0, true));
  await within('owner', () =>
    policy.saveApprovalPolicy({
      kind: 'leave',
      primaryUserId: String(ids.checker),
      enabled: true,
      revision: 0,
    }),
  );
  await expect(
    within('replacement', () =>
      payroll.decideRequest('leave', request, true, undefined, { version: 1 }),
    ),
  ).rejects.toThrow('policy changed');
  await within('employee', () => payroll.refreshRequestRouting('leave', request, 1));
  await expect(
    within('checker', () =>
      payroll.decideRequest('leave', request, true, undefined, { version: 1 }),
    ),
  ).rejects.toThrow('changed');
  await within('checker', () =>
    payroll.decideRequest('leave', request, true, undefined, { version: 2 }),
  );
});
it('keeps financial request approvers authorized and prevents client/foreign policy writes', async () => {
  const policy = await import('@/modules/payroll/services/approval-policy.service');
  await expect(
    within('owner', () =>
      policy.saveApprovalPolicy({
        kind: 'loan',
        primaryUserId: String(ids.replacement),
        enabled: true,
      }),
    ),
  ).rejects.toThrow('authorized');
  await expect(
    within('employee', () =>
      policy.saveApprovalPolicy({
        kind: 'leave',
        primaryUserId: String(ids.employee),
        enabled: true,
      }),
    ),
  ).rejects.toThrow('denied');
  await expect(
    within(
      'owner',
      () =>
        policy.saveApprovalPolicy({
          kind: 'leave',
          primaryUserId: String(ids.owner),
          enabled: true,
        }),
      otherTenant,
    ),
  ).rejects.toThrow('denied');
  await within('owner', () =>
    policy.saveApprovalPolicy({ kind: 'loan', primaryUserId: String(ids.hr), enabled: true }),
  );
  const loan = await within('employee', () =>
    payroll.savePayroll('loan', {
      self: true,
      kind: 'advance',
      principal: 200,
      installments: 1,
      startPeriod: '2099-01',
    }),
  );
  await expect(within('hr', () => payroll.decideRequest('loan', loan, true))).rejects.toThrow(
    'changed',
  );
  await within('hr', () => payroll.decideRequest('loan', loan, true, undefined, { version: 0 }));
  expect((await PAYROLL_MODELS.loan.findById(loan))?.status).toBe('active');
});
it('ignores forged routing metadata and confines the inbox to the assigned person', async () => {
  const policy = await import('@/modules/payroll/services/approval-policy.service');
  await within('owner', () =>
    policy.saveApprovalPolicy({
      kind: 'leave',
      primaryUserId: String(ids.replacement),
      enabled: true,
    }),
  );
  const request = await requestLeave({
    approvalRouting: { assignedUserId: String(ids.employee), route: 'primary' },
  });
  expect(
    (payroll.recordData(await leaveRow(request)).approvalRouting as Routing).assignedUserId,
  ).toBe(String(ids.replacement));
  expect(await within('cover', () => policy.routedRequestDetails('leave', request))).toBeNull();
  expect(await within('cover', policy.assignedPayrollRequests)).toHaveLength(0);
  expect(
    (await within('replacement', policy.assignedPayrollRequests)).map((row) => row.id),
  ).toEqual([request]);
});
it('applies a primary-team policy without letting an employee choose a more permissive route', async () => {
  const { TeamModel } = await import('@coex/shared/core/models/team.model');
  const policy = await import('@/modules/payroll/services/approval-policy.service');
  const teams = await TeamModel.create(
    ['Support', 'Delivery'].map((name) => ({
      tenantId,
      name,
      nameKey: name.toLowerCase(),
      status: 'active' as const,
      memberIds: [ids.employee],
    })),
  );
  await within('owner', () =>
    policy.saveApprovalPolicy({
      kind: 'leave',
      teamId: String(teams[0]._id),
      primaryUserId: String(ids.replacement),
      enabled: true,
    }),
  );
  await expect(requestLeave()).rejects.toThrow('primary team');
  await UserModel.updateOne({ _id: ids.employee }, { $set: { primaryTeamId: teams[0]._id } });
  const request = await requestLeave({ teamId: String(teams[1]._id) });
  expect((payroll.recordData(await leaveRow(request)).approvalRouting as Routing).teamId).toBe(
    String(teams[0]._id),
  );
});
it('routes payroll to an independent named backup and retains approval quorum', async () => {
  const policy = await import('@/modules/payroll/services/approval-policy.service');
  const setting = (await within('owner', () => payroll.listPayroll('settings')))[0];
  await UserModel.updateOne(
    { _id: ids.hr },
    { $addToSet: { permissionGrants: 'payroll.approve' } },
  );
  await within('owner', () =>
    payroll.savePayroll(
      'settings',
      { ...setting, approverUserIds: [String(ids.hr), String(ids.checker)] },
      Number(setting.version),
    ),
  );
  await within('owner', () =>
    policy.saveApprovalPolicy({
      kind: 'payroll_run',
      primaryUserId: String(ids.hr),
      backupUserId: String(ids.checker),
      enabled: true,
    }),
  );
  const runId = await create();
  await within('hr', () => payroll.changeRun(runId, 'calculate'));
  const route = await within('checker', () => payroll.runApprovalRoute(runId));
  expect(route?.route).toBe('backup');
  expect(route?.names).toEqual(['checker']);
  await within('checker', () => payroll.changeRun(runId, 'approve'));
  const config = (await within('owner', () => payroll.listPayroll('settings')))[0];
  await within('owner', () =>
    payroll.savePayroll('settings', { ...config, requiredApprovals: 2 }, Number(config.version)),
  );
  const live = await within('owner', () =>
    policy.resolveApprovalRouting('payroll_run', undefined, [String(ids.hr)]),
  );
  expect(live?.allowedIds).toHaveLength(0);
  const secondRun = await within('hr', () => payroll.createRun('2026-12', 'AED'));
  await within('hr', () => payroll.changeRun(secondRun, 'calculate'));
  await expect(within('checker', () => payroll.changeRun(secondRun, 'approve'))).rejects.toThrow(
    'independent payroll approver',
  );
  const latest = (await within('owner', () => payroll.listPayroll('settings')))[0];
  await within('owner', () =>
    payroll.savePayroll(
      'settings',
      { ...latest, approverUserIds: [String(ids.checker), String(ids.owner)] },
      Number(latest.version),
    ),
  );
  await within('owner', () =>
    policy.saveApprovalPolicy({
      kind: 'payroll_run',
      primaryUserId: String(ids.checker),
      backupUserId: String(ids.owner),
      enabled: true,
      revision: 0,
    }),
  );
  await within('hr', () => payroll.changeRun(secondRun, 'calculate'));
  await within('checker', () => payroll.changeRun(secondRun, 'approve'));
  expect((await PAYROLL_MODELS.run.findById(secondRun))?.status).toBe('calculated');
  await within('owner', () => payroll.changeRun(secondRun, 'approve'));
  expect((await PAYROLL_MODELS.run.findById(secondRun))?.status).toBe('approved');
});

it('routes around an approver with approved leave today', async () => {
  const policy = await import('@/modules/payroll/services/approval-policy.service');
  const replacementEmployee = await within('hr', () =>
    payroll.savePayroll('employee', {
      code: 'E-ABSENT',
      name: 'Absent approver',
      userId: String(ids.replacement),
      joinDate: '2026-01-01',
      currency: 'AED',
      payment: { method: 'cash' },
    }),
  );
  const day = new Date().toISOString().slice(0, 10);
  await PAYROLL_MODELS.leave.create({
    tenantId,
    key: 'historical-absence',
    employeeId: replacementEmployee,
    status: 'approved',
    data: {
      id: String(new Types.ObjectId()),
      tenantId: String(tenantId),
      employeeId: replacementEmployee,
      typeCode: 'ANNUAL',
      from: day,
      to: day,
      status: 'approved',
    },
  });
  await within('owner', () =>
    policy.saveApprovalPolicy({
      kind: 'leave',
      primaryUserId: String(ids.replacement),
      backupUserId: String(ids.checker),
      enabled: true,
    }),
  );
  const request = await requestLeave();
  expect(
    (payroll.recordData(await leaveRow(request)).approvalRouting as Routing).assignedUserId,
  ).toBe(String(ids.checker));
});

it('routes reimbursements to HR and lets explicit policy disable fall back only after refresh', async () => {
  const policy = await import('@/modules/payroll/services/approval-policy.service');
  await within('owner', () =>
    policy.saveApprovalPolicy({
      kind: 'reimbursement',
      primaryUserId: String(ids.hr),
      enabled: true,
    }),
  );
  const expense = await within('employee', () =>
    payroll.savePayroll('reimbursement', {
      self: true,
      category: 'Travel',
      amount: 75,
      date: '2099-01-05',
    }),
  );
  const detail = await within('hr', () => policy.routedRequestDetails('reimbursement', expense));
  expect(detail?.amount).toBe(75);
  expect(detail?.canDecide).toBe(true);
  await within('hr', () =>
    payroll.decideRequest('reimbursement', expense, true, '2099-01', { version: 0 }),
  );
  expect((await PAYROLL_MODELS.reimbursement.findById(expense))?.status).toBe('approved');
  await within('owner', () =>
    policy.saveApprovalPolicy({
      kind: 'leave',
      primaryUserId: String(ids.replacement),
      enabled: true,
    }),
  );
  const request = await requestLeave();
  await within('owner', () =>
    policy.saveApprovalPolicy({
      kind: 'leave',
      primaryUserId: String(ids.replacement),
      enabled: false,
      revision: 0,
    }),
  );
  await expect(
    within('replacement', () =>
      payroll.decideRequest('leave', request, false, undefined, { version: 0 }),
    ),
  ).rejects.toThrow('policy changed');
  await within('employee', () => payroll.refreshRequestRouting('leave', request, 0));
  const raw = payroll.recordData(await leaveRow(request));
  const { LeaveRequest } = await import('@coex/shared/payroll/schemas');
  expect(LeaveRequest.parse(raw).approvalRouting).toBeUndefined();
  await within('hr', () =>
    payroll.decideRequest('leave', request, false, undefined, { version: 1 }),
  );
});
