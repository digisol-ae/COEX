import { UserModel } from '@coex/shared/core/models/user.model';
import { connectToDatabase } from '@/lib/db';
import { repository } from '@/lib/repository';
import { getContext } from '@/lib/tenant-context';
import { RELEASE_JOURNEY_ID } from '../release-journey';
async function journeyActor() {
  await connectToDatabase();
  const actor = await repository(UserModel).findById(getContext().userId);
  if (
    !actor ||
    actor.status !== 'active' ||
    actor.mustChangePassword ||
    actor.role === 'client_contact'
  )
    throw new Error('Journey access denied.');
  return actor;
}
export async function hasSeenReleaseJourney() {
  return (await journeyActor()).releaseJourneySeen === RELEASE_JOURNEY_ID;
}
export async function acknowledgeReleaseJourney(outcome: 'completed' | 'skipped') {
  if (!['completed', 'skipped'].includes(outcome)) throw new Error('Invalid journey outcome.');
  const actor = await journeyActor();
  await repository(UserModel).updateOne(
    { _id: actor._id },
    { $set: { releaseJourneySeen: RELEASE_JOURNEY_ID, releaseJourneyOutcome: outcome } },
  );
}
