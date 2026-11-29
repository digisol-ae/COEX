import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

/** Flat organisational teams. These assignments never imply private work or payroll access. */
const teamSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    name: { type: String, required: true, trim: true },
    nameKey: { type: String, required: true },
    description: { type: String, default: '' },
    department: { type: String, default: '' },
    status: { type: String, enum: ['draft', 'active', 'archived'], default: 'draft' },
    memberIds: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },
    captainIds: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },
    managerIds: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },
    primaryManagerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    backupManagerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    endDate: { type: String, default: '' },
    revision: { type: Number, default: 0 },
    reviewMutex: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
teamSchema.index({ tenantId: 1, nameKey: 1 }, { unique: true });
teamSchema.index({ tenantId: 1, memberIds: 1 });
teamSchema.index({ tenantId: 1, managerIds: 1 });
export type Team = InferSchemaType<typeof teamSchema>;
export const TeamModel: Model<Team> =
  (models.Team as Model<Team>) ?? model<Team>('Team', teamSchema);
