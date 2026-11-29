import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

// Personal bookmarks, deliberately separate from scored daily commitment entries.
const deskFocusSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: ['task', 'project'], required: true },
    itemId: { type: Schema.Types.ObjectId, required: true },
  },
  { timestamps: true },
);
deskFocusSchema.index({ tenantId: 1, userId: 1, kind: 1, itemId: 1 }, { unique: true });
export type DeskFocus = InferSchemaType<typeof deskFocusSchema>;
export const DeskFocusModel: Model<DeskFocus> =
  (models.DeskFocus as Model<DeskFocus>) ?? model<DeskFocus>('DeskFocus', deskFocusSchema);
