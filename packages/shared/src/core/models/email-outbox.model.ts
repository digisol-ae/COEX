import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

/**
 * Email waiting to be sent.
 *
 * Nothing in a request sends mail directly. A slow or unavailable SMTP server must not make saving
 * a reply fail, and a failed send must be retried rather than lost, so requests write here and the
 * email worker delivers.
 */
const emailOutboxSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    sourceModule: {
      type: String,
      enum: ['tasks', 'tickets', 'crm', 'payroll', null],
      default: null,
    },
    kind: {
      type: String,
      enum: [
        'resource_share',
        'payroll_paid',
        'trial_registration',
        'portal_invitation',
        'auto_reply',
        'ticket_reply',
        'ticket_assigned',
        'customer_replied',
        'task_assigned',
        'commitment_changed',
        'task_review_requested',
        'mentioned',
        'contract_renewal',
        'next_step_due',
        'opportunity_stale',
        'contract_email',
        'activity_report',
        'daily_report',
        'password_reset',
        'ticket_created',
        'password_set_by_admin',
        'test',
      ],
      required: true,
    },
    /** Only when a specific sender was asked for, as a test email does; otherwise the kind decides. */
    sender: {
      type: String,
      enum: ['standard', 'alert', 'admin', 'contracts', null],
      default: null,
    },
    to: { type: String, required: true, lowercase: true, trim: true },
    cc: { type: [String], default: [] },
    subject: { type: String, required: true },
    text: { type: String, required: true },
    html: { type: String, default: null },
    /** Our own Message-ID, chosen up front so a customer's answer threads back to the ticket. */
    messageId: { type: String, default: null },
    signedCopyRequestId: { type: Schema.Types.ObjectId, default: null },
    inReplyTo: { type: String, default: null },
    references: { type: [String], default: [] },
    /** A public ticket reply: its files are added once stored, and read at send time. */
    ticketMessageId: { type: Schema.Types.ObjectId, ref: 'TicketMessage', default: null },
    attachments: {
      type: [
        {
          fileName: { type: String, required: true },
          contentType: { type: String, required: true },
          storageKey: { type: String, required: true },
        },
      ],
      default: [],
    },

    status: {
      type: String,
      enum: ['pending', 'sending', 'sent', 'failed'],
      default: 'pending',
      index: true,
    },
    sendAfter: { type: Date, default: Date.now, index: true },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: null },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true },
);

emailOutboxSchema.index(
  { tenantId: 1, signedCopyRequestId: 1 },
  { partialFilterExpression: { signedCopyRequestId: { $type: 'objectId' } } },
);
emailOutboxSchema.index({ status: 1, sendAfter: 1 });
emailOutboxSchema.index({ tenantId: 1, kind: 1, to: 1, createdAt: -1 });

export type EmailOutbox = InferSchemaType<typeof emailOutboxSchema>;

export const EmailOutboxModel: Model<EmailOutbox> =
  (models.EmailOutbox as Model<EmailOutbox>) ??
  model<EmailOutbox>('EmailOutbox', emailOutboxSchema);
