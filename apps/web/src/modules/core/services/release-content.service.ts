import { randomUUID } from 'node:crypto';
import { ReleaseContentModel } from '@coex/shared/core/models/release-content.model';
import { connectToDatabase } from '@/lib/db';
import { getContext } from '@/lib/tenant-context';
import {
  RELEASE_NOTES,
  MAJOR_RELEASE,
  TEAM_TODAY_RELEASE,
  COMPACT_WORK_RELEASE,
  TEAM_CONTROLS_RELEASE,
} from '../release-notes';
import {
  applyReleaseCommand,
  publishedContent,
  type ReleaseContentState,
  type ReleaseCommand,
} from '../release-content';
import { recordAudit } from './audit.service';

export async function getReleaseContent(): Promise<ReleaseContentState> {
  await connectToDatabase();
  const content = await ReleaseContentModel.findOne({ tenantId: getContext().tenantId }).lean();
  if (!content)
    return {
      version: 0,
      entries: RELEASE_NOTES.map((release) => ({
        draft: release,
        published: release,
        revision: release.id,
      })),
    };
  // Strip Mongoose internals before sending content to a client component.
  const entries: ReleaseContentState['entries'] = JSON.parse(JSON.stringify(content.entries));
  // Existing tenant topics stay intact. An explicitly managed draft/unpublished entry is respected.
  for (const release of [TEAM_TODAY_RELEASE, COMPACT_WORK_RELEASE, TEAM_CONTROLS_RELEASE]) {
    if (!entries.some((entry) => entry.draft.id === release.id))
      entries.unshift({ draft: release, published: release, revision: release.id });
  }
  return { version: content.version, entries };
}

export async function getPublishedReleases() {
  const content = publishedContent(await getReleaseContent());
  if (content.releases.some((release) => release.id === MAJOR_RELEASE.id)) return content;
  // The owner-requested platform release announcement also reaches workspaces with custom notes.
  const announcements = content.releases.filter((release) =>
    [TEAM_CONTROLS_RELEASE.id, COMPACT_WORK_RELEASE.id, TEAM_TODAY_RELEASE.id].includes(release.id),
  );
  if (announcements.length)
    return {
      releases: [
        ...announcements,
        MAJOR_RELEASE,
        ...content.releases.filter((release) => !announcements.includes(release)),
      ],
      latestId: content.latestId,
    };
  return { releases: [MAJOR_RELEASE, ...content.releases], latestId: MAJOR_RELEASE.id };
}

export async function changeReleaseContent(version: number, command: ReleaseCommand) {
  if (!Number.isInteger(version) || version < 0) throw new Error('Invalid content version.');
  const current = await getReleaseContent();
  if (current.version !== version)
    throw new Error('Content changed in another session. Reload before saving.');
  const next = applyReleaseCommand(current, command, randomUUID());
  const { tenantId } = getContext();
  if (version === 0) {
    try {
      await ReleaseContentModel.create({ tenantId, ...next });
    } catch (error) {
      if ((error as { code?: number }).code === 11000)
        throw new Error('Content changed in another session. Reload before saving.');
      throw error;
    }
  } else {
    const result = await ReleaseContentModel.updateOne({ tenantId, version }, { $set: next });
    if (!result.modifiedCount)
      throw new Error('Content changed in another session. Reload before saving.');
  }
  await recordAudit({
    action: `release_content.${command.kind}`,
    entityType: 'ReleaseContent',
    after: { id: command.kind === 'save' ? command.draft.id : command.id, version: next.version },
  });
  return next;
}
