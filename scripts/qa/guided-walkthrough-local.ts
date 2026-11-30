/** Synthetic walkthrough fixtures only. Never accepts a remote or production database. */
import mongoose from 'mongoose';
import { TenantModel } from '@coex/shared/core/models/tenant.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import { PAYROLL_MODELS } from '@coex/shared/payroll/models/record.model';
import { hashPassword } from '@/lib/password';
import { runWithContext } from '@/lib/tenant-context';
import { RELEASE_JOURNEY_ID } from '@/modules/core/release-journey';
import * as payroll from '@/modules/payroll/services/payroll.service';
async function main() {
  const uri = 'mongodb://127.0.0.1:27029/coex_test_navigation_browser?directConnection=true';
  if (process.env.MONGODB_URI !== uri)
    throw new Error('Isolated localhost review database required.');
  await mongoose.connect(uri);
  globalThis.__coexMongoose = { connection: mongoose, promise: Promise.resolve(mongoose) };
  let tenant = await TenantModel.findOne({ slug: 'guided-walkthrough-review' });
  if (tenant) {
    console.log('Synthetic walkthrough workspace already exists.');
    return;
  }
  tenant = await TenantModel.create({
    name: 'DigiSol Guided Review',
    slug: 'guided-walkthrough-review',
  });
  const passwordHash = await hashPassword('LocalReview-2026!');
  const users: { _id: mongoose.Types.ObjectId; name: string; email: string }[] = [];
  for (const name of ['owner', 'hr', 'approver', 'accounts', 'member'])
    users.push(
      await UserModel.create({
        tenantId: tenant._id,
        name: `Tour ${name}`,
        email: `tour-${name}@review.example.test`,
        role: name === 'owner' ? 'platform_admin' : 'agent',
        passwordHash,
        status: 'active',
        releaseJourneySeen: RELEASE_JOURNEY_ID,
      }),
    );
  const within = <T>(index: number, work: () => T) =>
    runWithContext(
      { tenantId: tenant!._id, userId: users[index]._id, isPlatformAdmin: index === 0 },
      work,
    );
  await within(0, () =>
    payroll.initializePayroll({
      hrIds: [String(users[1]._id)],
      approverIds: [String(users[2]._id)],
      accountsIds: [String(users[3]._id)],
    }),
  );
  const structure = (await within(1, () => payroll.listPayroll('structure')))[0];
  for (let index = 0; index < users.length; index++) {
    const employeeId = await within(1, () =>
      payroll.savePayroll('employee', {
        code: `TOUR-${index + 1}`,
        name: users[index].name,
        userId: String(users[index]._id),
        email: users[index].email,
        joinDate: '2026-11-01',
        currency: 'AED',
        payment: { method: 'bank', iban: `AE00SYNTHETIC${index}`, accountTitle: users[index].name },
      }),
    );
    await within(1, () =>
      payroll.savePayroll('assignment', {
        employeeId,
        structureId: String(structure.id),
        effectiveFrom: '2026-11-01',
        package: 3000,
        reason: 'Synthetic tutorial review assignment',
      }),
    );
  }
  for (const [index, period] of ['2026-11', '2026-12', '2027-01', '2027-02', '2027-03'].entries()) {
    const id = await within(1, () => payroll.createRun(period, 'AED'));
    if (index === 1 || index === 2) await within(1, () => payroll.changeRun(id, 'calculate'));
    if (index === 2) await within(2, () => payroll.changeRun(id, 'approve'));
  }
  const count = await PAYROLL_MODELS.run.countDocuments({ tenantId: tenant._id });
  console.log(
    `Synthetic tutorial workspace ready: five accounts, five employees and ${count} runs. No real records or payments.`,
  );
}
main().finally(() => mongoose.disconnect());
