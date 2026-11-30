import { Schema, model, models } from 'mongoose';

/** Platform-owned definitions; these are deliberately not ordinary tenant content. */
const content = new Schema(
  {
    key: { type: String, required: true, unique: true },
    draft: { type: Schema.Types.Mixed, required: true },
    published: { type: Schema.Types.Mixed, default: null },
    revision: { type: Number, default: 0 },
    history: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true },
);
const setting = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, required: true },
    key: { type: String, required: true },
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true },
);
setting.index({ tenantId: 1, key: 1 }, { unique: true });
const progress = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, required: true },
    userId: { type: Schema.Types.ObjectId, required: true },
    key: { type: String, required: true },
    version: { type: Number, required: true },
    major: { type: Number, required: true },
    status: { type: String, enum: ['active', 'skipped', 'completed'], required: true },
    step: { type: String, required: true },
  },
  { timestamps: true },
);
progress.index({ tenantId: 1, userId: 1, key: 1 }, { unique: true });
export const GuidedWalkthroughModel =
  models.GuidedWalkthrough ?? model('GuidedWalkthrough', content);
export const GuidedWalkthroughSettingModel =
  models.GuidedWalkthroughSetting ?? model('GuidedWalkthroughSetting', setting);
export const GuidedWalkthroughProgressModel =
  models.GuidedWalkthroughProgress ?? model('GuidedWalkthroughProgress', progress);
