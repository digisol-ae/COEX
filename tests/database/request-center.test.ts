import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { clearDatabase, connectForTests, disconnectFromTests } from '../setup';
import { runWithContext } from '@/lib/tenant-context';
import { TenantModel } from '@coex/shared/core/models/tenant.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import { SpaceModel } from '@coex/shared/tasks/models/space.model';
import { TaskModel } from '@coex/shared/tasks/models/task.model';
import { AgreementSignatureModel } from '@coex/shared/crm/models/agreement-signature.model';
import {
  myTaskReviewRequests,
  myTaskReviewApprovals,
  mySubmittedSigningRequests,
} from '@/modules/core/services/request-center.service';
const tenantId = new Types.ObjectId(),
  otherTenantId = new Types.ObjectId(),
  actorId = new Types.ObjectId(),
  otherId = new Types.ObjectId(),
  spaceId = new Types.ObjectId();
const asActor = <T>(fn: () => Promise<T>) =>
  runWithContext({ tenantId, userId: actorId, isPlatformAdmin: false }, fn);
beforeAll(() => connectForTests('request_center'));
afterAll(disconnectFromTests);
beforeEach(async () => {
  await clearDatabase();
  await TenantModel.create([
    { _id: tenantId, name: 'Request workspace', slug: 'requests-one' },
    { _id: otherTenantId, name: 'Other workspace', slug: 'requests-two' },
  ]);
  await UserModel.create({
    _id: actorId,
    tenantId,
    name: 'Actor',
    email: 'actor@example.test',
    role: 'tenant_admin',
  });
  await SpaceModel.create({ _id: spaceId, tenantId, name: 'Project' });
  const task = { tenantId, spaceId, status: 'To do' };
  await TaskModel.create([
    {
      ...task,
      number: 'T-1',
      title: 'My submission',
      review: { requestedBy: actorId, reviewerId: otherId, requestedAt: new Date() },
    },
    {
      ...task,
      number: 'T-2',
      title: 'My decision',
      review: { requestedBy: otherId, reviewerId: actorId, requestedAt: new Date() },
    },
    {
      ...task,
      number: 'T-3',
      title: 'Completed submission',
      review: {
        requestedBy: actorId,
        reviewerId: otherId,
        requestedAt: new Date(),
        reviewedAt: new Date(),
      },
    },
    {
      ...task,
      number: 'T-4',
      title: 'Completed decision',
      review: {
        requestedBy: otherId,
        reviewerId: actorId,
        requestedAt: new Date(),
        reviewedAt: new Date(),
      },
    },
    {
      ...task,
      tenantId: otherTenantId,
      number: 'T-5',
      title: 'Other tenant',
      review: { requestedBy: actorId, reviewerId: actorId, requestedAt: new Date() },
    },
  ]);
});
it('returns only my submitted reviews, including their completed status', async () => {
  const rows = await asActor(myTaskReviewRequests);
  expect(rows.map((row) => row.title).sort()).toEqual(['Completed submission', 'My submission']);
});
it('returns only pending reviews assigned to me, within this workspace', async () => {
  const rows = await asActor(myTaskReviewApprovals);
  expect(rows.map((row) => row.title)).toEqual(['My decision']);
});
it('lists only my sent signature requests and excludes document and signature material', async () => {
  const base = {
    tenantId,
    contractId: new Types.ObjectId(),
    contactId: new Types.ObjectId(),
    requestedBy: actorId,
    contractNumber: 'C-1',
    customerName: 'Client',
    signerName: 'Signer',
    signerEmail: 'signer@example.test',
    draftRevision: 1,
    body: 'Private body',
    bodyHash: 'private-hash',
    consentText: 'consent',
    expiresAt: new Date('2099-01-01'),
  };
  await AgreementSignatureModel.create([
    { ...base, tokenHash: 'own' },
    { ...base, contractId: new Types.ObjectId(), tokenHash: 'other-user', requestedBy: otherId },
    { ...base, tokenHash: 'other-tenant', tenantId: otherTenantId },
  ]);
  const rows = await asActor(mySubmittedSigningRequests);
  expect(rows).toHaveLength(1);
  for (const key of ['body', 'bodyHash', 'tokenHash', 'firstParty', 'signatureSealed'])
    expect(rows[0]).not.toHaveProperty(key);
});
