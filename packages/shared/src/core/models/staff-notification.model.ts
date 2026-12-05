import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

const schema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, required: true, index: true },
    userId: { type: Schema.Types.ObjectId, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    url: { type: String, required: true },
    sourceModule: { type: String, default: null },
    taskId: { type: Schema.Types.ObjectId, default: null },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);
schema.index({ tenantId: 1, userId: 1, createdAt: -1 });
if (models.StaffNotification && !models.StaffNotification.schema.path('taskId')) {
  models.StaffNotification.schema.add({ taskId: { type: Schema.Types.ObjectId, default: null } });
  models.StaffNotification.recompileSchema();
}
export type StaffNotification = InferSchemaType<typeof schema>;
export const StaffNotificationModel: Model<StaffNotification> =
  (models.StaffNotification as Model<StaffNotification>) ?? model('StaffNotification', schema);
