import { z } from 'zod';
import { UserModel } from '@coex/shared/core/models/user.model';
import { permissionsFor } from '@coex/shared/core/permissions';
import {
  GuidedWalkthroughModel,
  GuidedWalkthroughSettingModel,
  GuidedWalkthroughProgressModel,
} from '@coex/shared/core/models/guided-walkthrough.model';
import { connectToDatabase } from '@/lib/db';
import { getContext } from '@/lib/tenant-context';
import { moduleAvailable } from '@/modules/core/services/module-access.service';
import { requirePlatformAdministrator } from '@/modules/core/services/platform-access.service';
import { recordAudit } from '@/modules/core/services/audit.service';
import {
  AUDIENCES,
  WALKTHROUGH_DEFAULTS,
  WALKTHROUGH_TARGETS,
  payrollAudiences,
  walkthroughSteps,
  type WalkthroughContent,
} from './walkthrough-definitions';

const contentSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    enabled: z.boolean(),
    audiences: z.array(z.enum(AUDIENCES)).min(1).max(3),
    steps: z
      .array(
        z
          .object({
            target: z.string(),
            title: z.string().trim().min(1).max(100),
            body: z.string().trim().min(1).max(1600),
          })
          .strict(),
      )
      .min(1)
      .max(25),
  })
  .strict();
type Published = { content: WalkthroughContent; version: number; major: number };
async function actor() {
  await connectToDatabase();
  const context = getContext();
  const user = await UserModel.findOne({
    _id: context.userId,
    tenantId: context.tenantId,
    status: 'active',
    deletedAt: null,
    mustChangePassword: false,
  });
  if (!user || user.role === 'client_contact') throw new Error('Walkthrough access denied.');
  return user;
}
async function admin() {
  const user = await actor();
  if (
    !['platform_admin', 'tenant_admin'].includes(user.role) ||
    !permissionsFor(user).has('tenant.manage')
  )
    throw new Error('Only workspace administrators can manage walkthrough availability.');
  return user;
}
function definition(key: string) {
  const initial = WALKTHROUGH_DEFAULTS[key];
  if (!initial) throw new Error('Unknown walkthrough.');
  return initial;
}
function published(key: string, doc: { published?: Published | null } | null): Published {
  return doc?.published ?? { content: definition(key), version: 1, major: 1 };
}
export type WalkthroughTour = {
  id: string;
  title: string;
  version: number;
  major: number;
  steps: ReturnType<typeof walkthroughSteps>;
  progress: null | {
    status: 'active' | 'skipped' | 'completed';
    step: string;
    version: number;
    major: number;
  };
  updated: boolean;
};
export async function listMyWalkthroughs(): Promise<WalkthroughTour[]> {
  const user = await actor();
  const permissions = [...permissionsFor(user)];
  const audiences = payrollAudiences(permissions);
  if (!audiences.length || !(await moduleAvailable('payroll'))) return [];
  const { tenantId, userId } = getContext();
  const [docs, settings, records] = await Promise.all([
    GuidedWalkthroughModel.find({}),
    GuidedWalkthroughSettingModel.find({ tenantId }),
    GuidedWalkthroughProgressModel.find({ tenantId, userId }),
  ]);
  return Object.keys(WALKTHROUGH_DEFAULTS).flatMap((id) => {
    const live = published(
      id,
      docs.find((doc) => doc.key === id),
    );
    if (
      !live.content.enabled ||
      settings.some((s) => s.key === id && !s.enabled) ||
      !live.content.audiences.some((a) => audiences.includes(a))
    )
      return [];
    const steps = walkthroughSteps(live.content, permissions);
    if (!steps.length) return [];
    const row = records.find((p) => p.key === id);
    const progress = row
      ? { status: row.status, step: row.step, version: row.version, major: row.major }
      : null;
    return [
      {
        id,
        title: live.content.title,
        version: live.version,
        major: live.major,
        steps,
        progress,
        updated: Boolean(row && live.major > row.major),
      },
    ];
  });
}
export async function saveWalkthroughProgress(input: {
  id: string;
  version: number;
  step: string;
  status: 'active' | 'skipped' | 'completed';
}) {
  const tour = (await listMyWalkthroughs()).find((t) => t.id === input.id);
  if (!tour) throw new Error('This walkthrough is unavailable for your account.');
  if (tour.version !== input.version)
    throw new Error('The walkthrough was updated. Refresh and restart it from your account menu.');
  if (
    !['active', 'skipped', 'completed'].includes(input.status) ||
    !tour.steps.some((s) => s.target === input.step)
  )
    throw new Error('Invalid walkthrough progress.');
  const { tenantId, userId } = getContext();
  await GuidedWalkthroughProgressModel.updateOne(
    { tenantId, userId, key: tour.id },
    { $set: { version: tour.version, major: tour.major, status: input.status, step: input.step } },
    { upsert: true },
  );
}
export async function walkthroughManagement() {
  const user = await admin();
  const canEdit = user.role === 'platform_admin' && getContext().isPlatformAdmin;
  const [docs, settings] = await Promise.all([
    GuidedWalkthroughModel.find({}),
    GuidedWalkthroughSettingModel.find({ tenantId: getContext().tenantId }),
  ]);
  return {
    canEdit,
    entries: Object.keys(WALKTHROUGH_DEFAULTS).map((id) => {
      const doc = docs.find((d) => d.key === id),
        live = published(id, doc);
      return {
        id,
        draft: (canEdit ? (doc?.draft ?? live.content) : live.content) as WalkthroughContent,
        published: live.content,
        version: live.version,
        major: live.major,
        revision: Number(doc?.revision ?? 0),
        enabled: !settings.some((s) => s.key === id && !s.enabled),
      };
    }),
  };
}
export type WalkthroughManagement = Awaited<ReturnType<typeof walkthroughManagement>>;
export async function setWalkthroughEnabled(id: string, enabled: boolean) {
  await admin();
  definition(id);
  if (typeof enabled !== 'boolean') throw new Error('Invalid availability.');
  await GuidedWalkthroughSettingModel.updateOne(
    { tenantId: getContext().tenantId, key: id },
    { $set: { enabled } },
    { upsert: true },
  );
  await recordAudit({
    action: 'walkthrough.availability_changed',
    entityType: 'GuidedWalkthrough',
    after: { id, enabled },
  });
}
export async function saveWalkthroughDraft(id: string, raw: unknown, expectedRevision: number) {
  await requirePlatformAdministrator();
  await admin();
  const defaults = definition(id),
    content = contentSchema.parse(raw);
  const allowed = new Set(defaults.steps.map((s) => s.target));
  if (
    new Set(content.steps.map((s) => s.target)).size !== content.steps.length ||
    content.steps.some((s) => !allowed.has(s.target) || !WALKTHROUGH_TARGETS[s.target])
  )
    throw new Error(
      'Choose each predefined step at most once. Navigation targets cannot be edited.',
    );
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)
    throw new Error('Invalid draft revision.');
  try {
    const result = await GuidedWalkthroughModel.updateOne(
      { key: id, revision: expectedRevision },
      {
        $set: { draft: content, revision: expectedRevision + 1 },
        $setOnInsert: { published: null, history: [] },
      },
      { upsert: expectedRevision === 0 },
    );
    if (result.modifiedCount + result.upsertedCount !== 1)
      throw new Error('Draft changed. Refresh before saving again.');
  } catch (error) {
    if ((error as { code?: number }).code === 11000)
      throw new Error('Draft changed. Refresh before saving again.');
    throw error;
  }
  await recordAudit({
    action: 'walkthrough.draft_saved',
    entityType: 'GuidedWalkthrough',
    after: { id, revision: expectedRevision + 1 },
  });
}
export async function publishWalkthrough(
  id: string,
  expectedRevision: number,
  majorUpdate: boolean,
) {
  await requirePlatformAdministrator();
  await admin();
  definition(id);
  const doc = await GuidedWalkthroughModel.findOne({ key: id, revision: expectedRevision });
  if (!doc) throw new Error('Save the draft, then refresh before publishing.');
  const previous = published(id, doc);
  const content = contentSchema.parse(doc.draft);
  const next = {
    content,
    version: previous.version + 1,
    major: previous.major + (majorUpdate ? 1 : 0),
  };
  const result = await GuidedWalkthroughModel.updateOne(
    { _id: doc._id, revision: expectedRevision },
    {
      $set: { published: next },
      $inc: { revision: 1 },
      $push: { history: { $each: [previous], $slice: -20 } },
    },
  );
  if (result.modifiedCount !== 1) throw new Error('Draft changed. Refresh before publishing.');
  await recordAudit({
    action: 'walkthrough.published',
    entityType: 'GuidedWalkthrough',
    after: { id, version: next.version, major: next.major },
  });
}
