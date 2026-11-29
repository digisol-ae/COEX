import { connectToDatabase } from '@/lib/db';
import { getContext } from '@/lib/tenant-context';
import { repository } from '@/lib/repository';
import { TaskModel } from '@coex/shared/tasks/models/task.model';
import { AgreementSignatureModel } from '@coex/shared/crm/models/agreement-signature.model';
import { getTask } from '@/modules/tasks/services/task.service';
import { assertModuleAccess } from './module-access.service';

/** Submitted requests and assigned decisions are distinct, always scoped to the current actor. */
export async function myTaskReviewRequests() {
  await assertModuleAccess('tasks');
  await connectToDatabase();
  const rows = await repository(TaskModel)
    .find({ 'review.requestedBy': getContext().userId })
    .select('_id')
    .sort({ 'review.requestedAt': -1 });
  return (await Promise.all(rows.map((row) => getTask(String(row._id))))).filter(
    (row) => row !== null,
  );
}
export async function myTaskReviewApprovals() {
  await assertModuleAccess('tasks');
  await connectToDatabase();
  const rows = await repository(TaskModel)
    .find({ 'review.reviewerId': getContext().userId, 'review.reviewedAt': null })
    .select('_id')
    .sort({ 'review.requestedAt': -1 });
  return (await Promise.all(rows.map((row) => getTask(String(row._id))))).filter(
    (row) => row !== null,
  );
}
export async function mySubmittedSigningRequests() {
  await assertModuleAccess('crm');
  await connectToDatabase();
  return repository(AgreementSignatureModel)
    .find({ requestedBy: getContext().userId })
    .select('contractId contractNumber customerName status expiresAt')
    .sort({ createdAt: -1 })
    .lean();
}
