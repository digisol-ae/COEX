/** Synthetic drawer fixtures only; no real account or remote database is accepted. */
import mongoose from 'mongoose';
import { TenantModel } from '@coex/shared/core/models/tenant.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import { TrialApplicationModel } from '@coex/shared/core/models/trial-application.model';

async function main() {
  const uri = 'mongodb://127.0.0.1:27029/coex_test_navigation_browser?directConnection=true';
  if (process.env.MONGODB_URI !== uri) throw new Error('Dedicated local review database required.');
  await mongoose.connect(uri);
  if (mongoose.connection.name !== 'coex_test_navigation_browser')
    throw new Error('Wrong database.');
  const tenant = await TenantModel.findOneAndUpdate(
    { slug: 'account-recovery-review' },
    {
      $setOnInsert: { name: 'Account Recovery Review', slug: 'account-recovery-review' },
    },
    { upsert: true, returnDocument: 'after' },
  );
  for (const [index, status] of ['active', 'suspended', 'invited', 'active', 'active'].entries()) {
    const account = await UserModel.findOneAndUpdate(
      { tenantId: tenant._id, email: `recovery-${index + 1}@example.test` },
      {
        $setOnInsert: { name: `Review Administrator ${index + 1}`, role: 'tenant_admin', status },
      },
      { upsert: true, returnDocument: 'after' },
    );
    if (status === 'invited')
      await TrialApplicationModel.updateOne(
        { userId: account._id },
        {
          $setOnInsert: {
            tenantId: tenant._id,
            userId: account._id,
            companyName: tenant.name,
            slug: tenant.slug,
            adminName: account.name,
            email: account.email,
            status: 'approved',
            verificationTokenHash: 'synthetic-unused',
            verificationExpiresAt: new Date(),
            lastIssuedAt: new Date(Date.now() - 120_000),
          },
        },
        { upsert: true },
      );
  }
  console.log('Synthetic workspace with five administrator accounts ready. No emails queued.');
}
main().finally(() => mongoose.disconnect());
