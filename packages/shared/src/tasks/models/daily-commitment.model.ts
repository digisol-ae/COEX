import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

const schema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, required: true, index: true },
    userId: { type: Schema.Types.ObjectId, required: true },
    taskId: { type: Schema.Types.ObjectId, required: true },
    workDate: { type: String, required: true },
    addedById: { type: Schema.Types.ObjectId, required: true },
    completedAt: { type: Date, default: null },
    reopenedAt: { type: Date, default: null },
    removedAt: { type: Date, default: null },
    movedTo: { type: String, default: null },
    blocker: { type: String, default: '' },
    requestedDate: { type: String, default: null },
    requestReason: { type: String, default: '' },
    requestStatus: {
      type: String,
      enum: ['none', 'pending', 'accepted', 'declined'],
      default: 'none',
    },
    reviewedById: { type: Schema.Types.ObjectId, default: null },
    revision: { type: Number, default: 0 },
    history: {
      type: [
        new Schema(
          {
            action: { type: String, required: true },
            actorId: { type: Schema.Types.ObjectId, required: true },
            at: { type: Date, required: true },
            detail: { type: String, default: '' },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  { timestamps: true },
);
schema.index({ tenantId: 1, userId: 1, taskId: 1, workDate: 1 }, { unique: true });
export type DailyCommitment = InferSchemaType<typeof schema>;
export const DailyCommitmentModel: Model<DailyCommitment> =
  (models.DailyCommitment as Model<DailyCommitment>) ?? model('DailyCommitment', schema);
