import { renderSalaryPdf } from '../payslip-pdf';
import { TenantModel } from '@coex/shared/core/models/tenant.model';
import { Types } from 'mongoose';
import { z } from 'zod';
import { fileStorage } from '@/lib/storage';
import { getContext } from '@/lib/tenant-context';
import { connectToDatabase } from '@/lib/db';
import { permissionsFor } from '@coex/shared/core/permissions';
import { payrollRepo, recordData, requirePayroll, type RunData } from './payroll.service';
import { recordAudit } from '@/modules/core/services/audit.service';

export async function uploadPayrollFile(
  recordId: string,
  kind: 'reimbursement' | 'run',
  file: { name: string; type: string; body: Buffer },
) {
  const user = await requirePayroll('payroll.read.own');
  const manage = permissionsFor(user).has('payroll.manage');
  const record = await payrollRepo(kind).findById(
    z
      .string()
      .regex(/^[a-f\d]{24}$/i)
      .parse(recordId),
  );
  if (!record || !['submitted', 'draft', 'calculated'].includes(record.status))
    throw new Error('Editable payroll record not found.');
  if (!manage) {
    if (kind !== 'reimbursement') throw new Error('Payroll access denied.');
    const employee = await payrollRepo('employee').findOne({ userId: String(getContext().userId) });
    if (!employee || record.employeeId !== String(employee._id))
      throw new Error('Payroll access denied.');
  }
  if (
    !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.body.length > 3 * 1024 * 1024
  )
    throw new Error('Use a PDF, PNG, JPEG or WebP file, at most 3 MB.');
  const saved = await fileStorage().put({
    tenantId: String(getContext().tenantId),
    fileName: file.name,
    contentType: file.type,
    body: file.body,
  });
  try {
    const db = await connectToDatabase();
    return await db.connection.transaction(async (session) => {
      const current = await payrollRepo(kind).updateOne(
        {
          _id: record._id,
          version: record.version,
          status: { $in: ['submitted', 'draft', 'calculated'] },
        },
        { $inc: { version: 1 } },
        { session },
      );
      if (!current) throw new Error('Record changed during upload.');
      const row = await payrollRepo('attachment').create(
        {
          key: new Types.ObjectId().toString(),
          employeeId: record.employeeId,
          status: 'active',
          data: {
            recordId: String(record._id),
            kind,
            fileName: file.name.replace(/[\r\n"\\/]/g, '_').slice(0, 150),
            contentType: file.type,
            storageKey: saved.key,
            bytes: saved.bytes,
          },
        },
        { session },
      );
      await recordAudit(
        { action: 'payroll.attachment_added', entityType: 'Payroll', entityId: row._id },
        session,
      );
      return String(row._id);
    });
  } catch (error) {
    await fileStorage().remove(saved.key);
    throw error;
  }
}
export async function payrollAttachments(recordId: string, own = false) {
  await requirePayroll(own ? 'payroll.read.own' : 'payroll.read.all');
  const rows = await payrollRepo('attachment').find({ 'data.recordId': recordId });
  if (own) {
    const employee = await payrollRepo('employee').findOne({ userId: String(getContext().userId) });
    if (!employee) return [];
    return rows
      .filter((row) => row.employeeId === String(employee._id))
      .map((row) => ({ id: String(row._id), name: String(row.data.fileName) }));
  }
  return rows.map((row) => ({ id: String(row._id), name: String(row.data.fileName) }));
}
export async function getPayrollFile(attachmentId: string) {
  const user = await requirePayroll('payroll.read.own');
  const row = await payrollRepo('attachment').findById(attachmentId);
  if (!row) throw new Error('File not found.');
  if (!permissionsFor(user).has('payroll.read.all')) {
    const employee = await payrollRepo('employee').findOne({ userId: String(getContext().userId) });
    if (!employee || row.employeeId !== String(employee._id)) throw new Error('File not found.');
  }
  return {
    body: await fileStorage().get(String(row.data.storageKey)),
    name: String(row.data.fileName),
  };
}
export async function payslipPdf(runId: string, employeeId: string, own = false, bank = false) {
  await requirePayroll(own ? 'payroll.read.own' : 'payroll.read.all');
  const row = await payrollRepo('run').findById(runId);
  if (!row) throw new Error('Payslip not found.');
  const run = recordData(row) as RunData;
  if (own) {
    const employee = await payrollRepo('employee').findOne({ userId: String(getContext().userId) });
    if (
      !employee ||
      String(employee._id) !== employeeId ||
      !['paid', 'locked'].includes(run.status)
    )
      throw new Error('Payslip not found.');
  }
  const slip = run.payslips.find((p) => p.employeeId === employeeId && (!own || !p.hold));
  if (!slip) throw new Error('Payslip not found.');
  const employee = run.employeeSnapshots?.find((e) => e.id === employeeId);
  const tenant = await TenantModel.findById(getContext().tenantId).lean();
  const account = employee?.payment.iban || employee?.payment.accountNo;
  // Both employee and bank copies contain salary only; work activity is a separate report.
  void bank;
  return renderSalaryPdf({
    slip,
    companyName: tenant?.name ?? 'Payslip',
    address: tenant?.branding?.letterhead?.address,
    logoDataUrl: tenant?.branding?.letterhead?.logoDataUrl,
    designation: employee?.designation,
    department: employee?.department,
    paymentMethod: employee?.payment.method,
    accountLast4: account?.slice(-4),
    status: run.status,
    paymentRef: run.paymentRef,
    ytd: run.yearToDate?.[employeeId],
  });
}
