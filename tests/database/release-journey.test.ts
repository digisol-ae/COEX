import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { connectForTests, clearDatabase, createTestTenants, disconnectFromTests } from '../setup';
import { runWithContext } from '@/lib/tenant-context';
import { UserModel } from '@coex/shared/core/models/user.model';
import { ReleaseContentModel } from '@coex/shared/core/models/release-content.model';
import {
  hasSeenReleaseJourney,
  acknowledgeReleaseJourney,
} from '@/modules/core/services/release-journey.service';
import { getPublishedReleases } from '@/modules/core/services/release-content.service';
import {
  MAJOR_RELEASE,
  TEAM_TODAY_RELEASE,
  COMPACT_WORK_RELEASE,
  TEAM_CONTROLS_RELEASE,
} from '@/modules/core/release-notes';
const tenantId = new Types.ObjectId(),
  otherTenant = new Types.ObjectId(),
  actorId = new Types.ObjectId(),
  colleagueId = new Types.ObjectId();
const within = <T>(fn: () => T, workspace = tenantId) =>
  runWithContext({ tenantId: workspace, userId: actorId, isPlatformAdmin: false }, fn);
beforeAll(() => connectForTests('release_journey'));
afterAll(disconnectFromTests);
beforeEach(async () => {
  await clearDatabase();
  await createTestTenants(tenantId, otherTenant);
  await UserModel.create([
    { _id: actorId, tenantId, name: 'Member', email: 'member@journey.test', role: 'agent' },
    {
      _id: colleagueId,
      tenantId,
      name: 'Colleague',
      email: 'colleague@journey.test',
      role: 'agent',
    },
  ]);
});
it('shows once for an existing account, then persists completion only on that account', async () => {
  expect(await within(hasSeenReleaseJourney)).toBe(false);
  await within(() => acknowledgeReleaseJourney('completed'));
  expect(await within(hasSeenReleaseJourney)).toBe(true);
  expect((await UserModel.findById(actorId))?.releaseJourneyOutcome).toBe('completed');
  expect((await UserModel.findById(colleagueId))?.releaseJourneySeen).toBeNull();
});
it('persists Skip without acknowledging or resetting release notes', async () => {
  await within(() => acknowledgeReleaseJourney('skipped'));
  expect(await within(hasSeenReleaseJourney)).toBe(true);
  const user = await UserModel.findById(actorId);
  expect(user?.releaseNotesSeen).toBeNull();
  expect(user?.releaseJourneyOutcome).toBe('skipped');
});
it('rejects foreign context, clients and suspended actors', async () => {
  await expect(within(hasSeenReleaseJourney, otherTenant)).rejects.toThrow('Journey access denied');
  await UserModel.updateOne({ _id: actorId }, { $set: { role: 'client_contact' } });
  await expect(within(() => acknowledgeReleaseJourney('completed'))).rejects.toThrow();
  await UserModel.updateOne({ _id: actorId }, { $set: { role: 'agent', status: 'suspended' } });
  await expect(within(hasSeenReleaseJourney)).rejects.toThrow();
});
it('rejects an arbitrary completion outcome', async () => {
  await expect(within(() => acknowledgeReleaseJourney('other' as 'completed'))).rejects.toThrow(
    'Invalid journey outcome',
  );
});
it('includes the platform major announcement alongside tenant-authored notes without a content write', async () => {
  await ReleaseContentModel.create({
    tenantId,
    version: 1,
    entries: [
      {
        draft: {
          id: 'custom',
          date: '28 November 2026',
          title: 'Workspace update',
          sections: [{ heading: 'Changes', items: ['Custom update'] }],
        },
        published: {
          id: 'custom',
          date: '28 November 2026',
          title: 'Workspace update',
          sections: [{ heading: 'Changes', items: ['Custom update'] }],
        },
        revision: 'custom-revision',
      },
    ],
  });
  const notes = await within(getPublishedReleases);
  expect(notes.releases.map((note) => note.id)).toEqual([
    TEAM_CONTROLS_RELEASE.id,
    COMPACT_WORK_RELEASE.id,
    TEAM_TODAY_RELEASE.id,
    MAJOR_RELEASE.id,
    'custom',
  ]);
  expect(notes.latestId).toBe(TEAM_CONTROLS_RELEASE.id);
  expect((await ReleaseContentModel.findOne({ tenantId }))?.version).toBe(1);
});
