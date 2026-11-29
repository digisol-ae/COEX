import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';
const schema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, required: true, index: true },
    kind: { type: String, enum: ['leave', 'loan', 'reimbursement', 'payroll_run'], required: true },
    scopeKey: { type: String, required: true },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
    primaryUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    backupUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    enabled: { type: Boolean, default: true },
    revision: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
schema.index({ tenantId: 1, kind: 1, scopeKey: 1 }, { unique: true });
export type ApprovalPolicy = InferSchemaType<typeof schema>;
export const ApprovalPolicyModel: Model<ApprovalPolicy> =
  (models.PayrollApprovalPolicy as Model<ApprovalPolicy>) ??
  model<ApprovalPolicy>('PayrollApprovalPolicy', schema);
