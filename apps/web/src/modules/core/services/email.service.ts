import { StaffNotificationModel } from '@coex/shared/core/models/staff-notification.model';
import { moduleAvailable, workspaceModules } from './module-access.service';
import type { WorkspaceModule } from '@coex/shared/core/modules';
import { STAFF_ROLES } from '@coex/shared/core/permissions';
import { Types, type ClientSession } from 'mongoose';
import nodemailer, { type Transporter } from 'nodemailer';
import { ImapFlow } from 'imapflow';
import { connectToDatabase } from '@/lib/db';
import { getContext } from '@/lib/tenant-context';
import { openSecret, sealSecret } from '@/lib/secret-box';
import { fileStorage } from '@/lib/storage';
import { EmailSettingsModel } from '@coex/shared/core/models/email-settings.model';
import { EmailOutboxModel } from '@coex/shared/core/models/email-outbox.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import { recordAudit } from './audit.service';
import { permissionsFor, type Role } from '@coex/shared/core/permissions';

/**
 * Email for a tenant: its settings, the outbox every request writes to, and the delivery the email
 * worker runs. Requests never talk to an SMTP server; they queue, and the worker sends and retries.
 *
 * Customer facing mail (auto replies and public ticket replies) and staff alerts share one SMTP
 * account, configured in Setup, Email.
 */

export type OutboxKind =
  | 'payroll_paid'
  | 'trial_registration'
  | 'portal_invitation'
  | 'resource_share'
  | 'auto_reply'
  | 'ticket_reply'
  | 'ticket_assigned'
  | 'customer_replied'
  | 'task_review_requested'
  | 'commitment_changed'
  | 'task_assigned'
  | 'mentioned'
  | 'contract_renewal'
  | 'next_step_due'
  | 'opportunity_stale'
  | 'contract_email'
  | 'activity_report'
  | 'daily_report'
  | 'password_reset'
  | 'ticket_created'
  | 'password_set_by_admin'
  | 'test';

/**
 * Which address each kind of mail comes from (John, 28 Sep 2026). Customers always hear from the
 * standard address they write to; staff alerts come from Alert, so people can filter them; account
 * and security mail comes from Admin, so it is never mistaken for a routine notification.
 */
export type SenderRole = 'standard' | 'alert' | 'admin' | 'contracts';

const SENDER_FOR: Record<OutboxKind, SenderRole> = {
  payroll_paid: 'admin',
  trial_registration: 'admin',
  portal_invitation: 'admin',
  resource_share: 'standard',
  auto_reply: 'standard',
  ticket_reply: 'standard',
  test: 'standard',
  ticket_created: 'alert',
  ticket_assigned: 'alert',
  customer_replied: 'alert',
  task_review_requested: 'alert',
  commitment_changed: 'alert',
  task_assigned: 'alert',
  mentioned: 'alert',
  contract_renewal: 'alert',
  next_step_due: 'alert',
  opportunity_stale: 'alert',
  contract_email: 'contracts',
  activity_report: 'alert',
  daily_report: 'alert',
  password_reset: 'admin',
  password_set_by_admin: 'admin',
};

export function senderRoleFor(kind: OutboxKind): SenderRole {
  return SENDER_FOR[kind];
}

type StaffAlert =
  | 'ticket_assigned'
  | 'customer_replied'
  | 'task_review_requested'
  | 'commitment_changed'
  | 'task_assigned'
  | 'mentioned'
  | 'ticket_created'
  | 'contract_renewal'
  | 'next_step_due'
  | 'opportunity_stale';

export type NewTicketAlert = 'off' | 'admins' | 'desk';

export interface SenderView {
  fromName: string;
  fromAddress: string;
  ownAccount: boolean;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  hasPassword: boolean;
  lastError: string | null;
}

export interface SenderInput {
  fromName: string;
  fromAddress: string;
  ownAccount: boolean;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  /** Blank keeps the stored password. */
  password: string;
}

const MAX_ATTEMPTS = 5;

export function appBaseUrl(): string {
  return (process.env.COEX_APP_URL ?? process.env.AUTH_URL ?? 'https://coex.digisol.ae').replace(
    /\/+$/,
    '',
  );
}

function isEmailAddress(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function settingsFor(tenantId: Types.ObjectId | string) {
  await connectToDatabase();
  return EmailSettingsModel.findOne({ tenantId });
}

/* ------------------------------------------------------------------------------------------------
 * Settings, as the Setup screen sees them. Passwords never leave the server; the screen only learns
 * whether one is stored.
 * ---------------------------------------------------------------------------------------------- */

export interface EmailSettingsView {
  inbound: {
    enabled: boolean;
    host: string;
    port: number;
    secure: boolean;
    username: string;
    hasPassword: boolean;
    queueId: string | null;
    started: boolean;
    lastCheckedAt: Date | null;
    lastError: string | null;
  };
  outbound: {
    enabled: boolean;
    host: string;
    port: number;
    secure: boolean;
    username: string;
    hasPassword: boolean;
    fromName: string;
    fromAddress: string;
    lastError: string | null;
  };
  senders: { alert: SenderView; admin: SenderView; contracts: SenderView };
  contractTemplates: ContractTemplates;
  customer: {
    autoReplyEnabled: boolean;
    autoReplyBody: string;
    emailPublicReplies: boolean;
  };
  staff: {
    ticketAssigned: boolean;
    customerReplied: boolean;
    taskAssigned: boolean;
    mentioned: boolean;
    contractRenewal: boolean;
    nextStepDue: boolean;
    opportunityStale: boolean;
    ticketCreated: NewTicketAlert;
  };
  dailyReport: { enabled: boolean; minimumHours: number; summaryRecipients: string[] };
  pendingCount: number;
  failedCount: number;
}

async function settingsDocument() {
  const { tenantId } = getContext();
  await connectToDatabase();
  return (
    (await EmailSettingsModel.findOne({ tenantId })) ??
    (await EmailSettingsModel.create({ tenantId }))
  );
}

type StoredSender = {
  fromName?: string | null;
  fromAddress?: string | null;
  ownAccount?: boolean | null;
  host?: string | null;
  port?: number | null;
  secure?: boolean | null;
  username?: string | null;
  passwordSealed?: string | null;
  lastError?: string | null;
};

function senderView(stored: StoredSender | null | undefined): SenderView {
  return {
    fromName: stored?.fromName ?? '',
    fromAddress: stored?.fromAddress ?? '',
    ownAccount: stored?.ownAccount ?? false,
    host: stored?.host ?? '',
    port: stored?.port ?? 465,
    secure: stored?.secure ?? true,
    username: stored?.username ?? '',
    hasPassword: Boolean(stored?.passwordSealed),
    lastError: stored?.lastError ?? null,
  };
}

export const CONTRACT_TEMPLATE_KEYS = ['renewal', 'expired', 'general'] as const;
export type ContractTemplateKey = (typeof CONTRACT_TEMPLATE_KEYS)[number];
export type ContractTemplates = Record<ContractTemplateKey, { subject: string; body: string }>;

function trimTemplate(template: { subject: string; body: string }) {
  return { subject: template.subject.trim(), body: template.body.trim() };
}

function contractTemplatesOf(settings: SettingsDocument): ContractTemplates {
  const stored = settings.contractTemplates;
  const pick = (key: ContractTemplateKey) => ({
    subject: stored?.[key]?.subject ?? '',
    body: stored?.[key]?.body ?? '',
  });
  return { renewal: pick('renewal'), expired: pick('expired'), general: pick('general') };
}

/** The three templates staff choose from when they email a contract's contacts. */
export async function getContractTemplates(): Promise<ContractTemplates> {
  return contractTemplatesOf(await settingsDocument());
}

function applySender(
  role: 'alert' | 'admin' | 'contracts',
  input: SenderInput,
  stored: StoredSender | null | undefined,
): StoredSender {
  const label = role === 'alert' ? 'Alert' : role === 'admin' ? 'Admin' : 'Contracts';
  const fromAddress = input.fromAddress.trim().toLowerCase();
  const passwordSealed = input.password
    ? sealSecret(input.password)
    : (stored?.passwordSealed ?? null);

  if (fromAddress && !isEmailAddress(fromAddress)) {
    throw new Error(`Enter a valid address for the ${label} sender.`);
  }
  if (fromAddress && input.ownAccount) {
    if (!input.host.trim()) throw new Error(`The ${label} sender needs an SMTP server.`);
    if (input.username.trim() && !passwordSealed) {
      throw new Error(`Enter the ${label} sender's password.`);
    }
  }

  return {
    fromName: input.fromName.trim(),
    fromAddress,
    ownAccount: input.ownAccount,
    host: input.host.trim(),
    port: input.port || 465,
    secure: input.secure,
    username: input.username.trim(),
    passwordSealed,
    lastError: input.password ? null : (stored?.lastError ?? null),
  };
}

export async function getEmailSettings(): Promise<EmailSettingsView> {
  const settings = await settingsDocument();
  const { tenantId } = getContext();
  const [pendingCount, failedCount] = await Promise.all([
    EmailOutboxModel.countDocuments({ tenantId, status: { $in: ['pending', 'sending'] } }),
    EmailOutboxModel.countDocuments({ tenantId, status: 'failed' }),
  ]);
  const inbound = settings.inbound!;
  const outbound = settings.outbound!;
  const customer = settings.customer!;
  const staff = settings.staff!;

  return {
    inbound: {
      enabled: inbound.enabled ?? false,
      host: inbound.host ?? '',
      port: inbound.port ?? 993,
      secure: inbound.secure ?? true,
      username: inbound.username ?? '',
      hasPassword: Boolean(inbound.passwordSealed),
      queueId: inbound.queueId ? String(inbound.queueId) : null,
      started: inbound.lastUid !== null && inbound.lastUid !== undefined,
      lastCheckedAt: inbound.lastCheckedAt ?? null,
      lastError: inbound.lastError ?? null,
    },
    outbound: {
      enabled: outbound.enabled ?? false,
      host: outbound.host ?? '',
      port: outbound.port ?? 465,
      secure: outbound.secure ?? true,
      username: outbound.username ?? '',
      hasPassword: Boolean(outbound.passwordSealed),
      fromName: outbound.fromName ?? '',
      fromAddress: outbound.fromAddress ?? '',
      lastError: outbound.lastError ?? null,
    },
    senders: {
      alert: senderView(settings.senders?.alert),
      admin: senderView(settings.senders?.admin),
      contracts: senderView(settings.senders?.contracts),
    },
    contractTemplates: contractTemplatesOf(settings),
    customer: {
      autoReplyEnabled: customer.autoReplyEnabled ?? false,
      autoReplyBody: customer.autoReplyBody ?? '',
      emailPublicReplies: customer.emailPublicReplies ?? true,
    },
    staff: {
      ticketAssigned: staff.ticketAssigned ?? true,
      customerReplied: staff.customerReplied ?? true,
      taskAssigned: staff.taskAssigned ?? true,
      mentioned: staff.mentioned ?? true,
      contractRenewal: staff.contractRenewal ?? true,
      nextStepDue: staff.nextStepDue ?? true,
      opportunityStale: staff.opportunityStale ?? true,
      ticketCreated: (staff.ticketCreated as NewTicketAlert | undefined) ?? 'admins',
    },
    dailyReport: {
      enabled: settings.dailyReport?.enabled ?? false,
      minimumHours: settings.dailyReport?.minimumHours ?? 6,
      summaryRecipients: [...(settings.dailyReport?.summaryRecipients ?? [])],
    },
    pendingCount,
    failedCount,
  };
}

export interface EmailSettingsInput {
  inbound: {
    enabled: boolean;
    host: string;
    port: number;
    secure: boolean;
    username: string;
    /** Blank keeps the stored password. */
    password: string;
    queueId: string | null;
  };
  outbound: {
    enabled: boolean;
    host: string;
    port: number;
    secure: boolean;
    username: string;
    password: string;
    fromName: string;
    fromAddress: string;
  };
  senders: { alert: SenderInput; admin: SenderInput; contracts: SenderInput };
  contractTemplates: ContractTemplates;
  customer: EmailSettingsView['customer'];
  staff: EmailSettingsView['staff'];
  dailyReport: EmailSettingsView['dailyReport'];
}

export async function saveEmailSettings(input: EmailSettingsInput): Promise<void> {
  const settings = await settingsDocument();
  const context = getContext();
  const inbound = settings.inbound!;
  const outbound = settings.outbound!;

  const inboundHost = input.inbound.host.trim();
  const inboundUser = input.inbound.username.trim();
  const inboundPassword = input.inbound.password
    ? sealSecret(input.inbound.password)
    : inbound.passwordSealed;

  if (input.inbound.enabled) {
    if (!inboundHost || !inboundUser)
      throw new Error('The support mailbox needs a server and a username.');
    if (!inboundPassword) throw new Error('Enter the support mailbox password.');
    if (!input.inbound.queueId) throw new Error('Choose the queue new email tickets go to.');
  }

  // A different mailbox starts from its own newest message, never from the old mailbox's position.
  const mailboxChanged = inboundHost !== inbound.host || inboundUser !== inbound.username;
  const turnedOn = input.inbound.enabled && !inbound.enabled;

  inbound.enabled = input.inbound.enabled;
  inbound.host = inboundHost;
  inbound.port = input.inbound.port || 993;
  inbound.secure = input.inbound.secure;
  inbound.username = inboundUser;
  inbound.passwordSealed = inboundPassword ?? null;
  inbound.queueId = input.inbound.queueId ? new Types.ObjectId(input.inbound.queueId) : null;
  if (mailboxChanged) {
    inbound.lastUid = null;
    inbound.retryUid = null;
    inbound.retryAttempts = 0;
  }
  if (turnedOn || mailboxChanged || !inbound.actorUserId) inbound.actorUserId = context.userId;
  if (input.inbound.password || mailboxChanged) inbound.lastError = null;

  const fromAddress = input.outbound.fromAddress.trim().toLowerCase();
  const outboundPassword = input.outbound.password
    ? sealSecret(input.outbound.password)
    : outbound.passwordSealed;

  if (input.outbound.enabled) {
    if (!input.outbound.host.trim()) throw new Error('The sending account needs an SMTP server.');
    if (!isEmailAddress(fromAddress)) throw new Error('Enter a valid From address.');
    if (input.outbound.username.trim() && !outboundPassword) {
      throw new Error('Enter the sending account password.');
    }
  }

  outbound.enabled = input.outbound.enabled;
  outbound.host = input.outbound.host.trim();
  outbound.port = input.outbound.port || 465;
  outbound.secure = input.outbound.secure;
  outbound.username = input.outbound.username.trim();
  outbound.passwordSealed = outboundPassword ?? null;
  outbound.fromName = input.outbound.fromName.trim();
  outbound.fromAddress = fromAddress;
  if (input.outbound.password) outbound.lastError = null;

  const alert = applySender('alert', input.senders.alert, settings.senders?.alert);
  const admin = applySender('admin', input.senders.admin, settings.senders?.admin);
  const contracts = applySender('contracts', input.senders.contracts, settings.senders?.contracts);
  settings.set('senders', { alert, admin, contracts });

  for (const key of CONTRACT_TEMPLATE_KEYS) {
    const template = input.contractTemplates[key];
    if (!template.subject.trim() || !template.body.trim()) {
      throw new Error('Each contract email template needs a subject and a body.');
    }
  }
  settings.set('contractTemplates', {
    renewal: trimTemplate(input.contractTemplates.renewal),
    expired: trimTemplate(input.contractTemplates.expired),
    general: trimTemplate(input.contractTemplates.general),
  });

  if (input.customer.autoReplyEnabled && !input.customer.autoReplyBody.trim()) {
    throw new Error('Write the automatic reply, or turn it off.');
  }
  settings.customer = {
    autoReplyEnabled: input.customer.autoReplyEnabled,
    autoReplyBody: input.customer.autoReplyBody.trim(),
    emailPublicReplies: input.customer.emailPublicReplies,
  };
  settings.staff = { ...input.staff };

  const reportHours = Number(input.dailyReport.minimumHours);
  if (!(reportHours >= 0.5 && reportHours <= 14)) {
    throw new Error('The daily report target must be between half an hour and 14 hours.');
  }
  const reportRecipients = [
    ...new Set(input.dailyReport.summaryRecipients.map((address) => address.trim().toLowerCase())),
  ].filter(Boolean);
  const badAddress = reportRecipients.find((address) => !isEmailAddress(address));
  if (badAddress) throw new Error(`${badAddress} is not a valid email address.`);
  // Set field by field so the day already reported on is never overwritten by a settings save.
  settings.set('dailyReport.enabled', input.dailyReport.enabled);
  settings.set('dailyReport.minimumHours', reportHours);
  settings.set('dailyReport.summaryRecipients', reportRecipients);
  settings.updatedById = context.userId;

  await settings.save();

  // Settings, never secrets, go to the audit log.
  await recordAudit({
    action: 'email.settings.updated',
    entityType: 'EmailSettings',
    entityId: settings._id,
    after: {
      inboundEnabled: inbound.enabled,
      inboundMailbox: inbound.username,
      outboundEnabled: outbound.enabled,
      fromAddress: outbound.fromAddress,
      alertFrom: alert.fromAddress || null,
      adminFrom: admin.fromAddress || null,
      contractsFrom: contracts.fromAddress || null,
      autoReply: input.customer.autoReplyEnabled,
      emailPublicReplies: input.customer.emailPublicReplies,
      staff: input.staff,
      dailyReport: { ...input.dailyReport, summaryRecipients: reportRecipients },
    },
  });
}

/* ------------------------------------------------------------------------------------------------
 * Queueing.
 * ---------------------------------------------------------------------------------------------- */

/** A Message-ID we choose ourselves, so replies to it can be matched back to the ticket. */
export async function newMessageId(): Promise<string> {
  const settings = await settingsFor(getContext().tenantId);
  const domain =
    settings?.outbound?.fromAddress?.split('@')[1] ??
    new URL(appBaseUrl()).hostname ??
    'coex.local';
  return `<${new Types.ObjectId().toHexString()}.coex@${domain}>`;
}

export interface CustomerReplySender {
  role: SenderRole;
  address: string;
  name: string;
}

/** Return configured addresses only; passwords and SMTP credentials never reach the reply form. */
export async function customerReplySenders(): Promise<CustomerReplySender[]> {
  const settings = await settingsFor(getContext().tenantId);
  if (!settings?.outbound?.enabled) return [];
  const senders: CustomerReplySender[] = [];
  if (settings.outbound.fromAddress)
    senders.push({
      role: 'standard',
      address: settings.outbound.fromAddress,
      name: settings.outbound.fromName || 'Standard',
    });
  for (const role of ['alert', 'admin'] as const) {
    const sender = settings.senders?.[role];
    if (sender?.fromAddress)
      senders.push({ role, address: sender.fromAddress, name: sender.fromName || role });
  }
  return senders;
}

export async function validateCustomerReplySender(
  sender?: string,
): Promise<SenderRole | undefined> {
  if (!sender) return undefined;
  const configured = await customerReplySenders();
  const selected = configured.find((option) => option.role === sender);
  if (!selected) throw new Error('Choose a configured sending email address.');
  return selected.role;
}

function mailModule(kind: string): WorkspaceModule | null {
  if (kind === 'payroll_paid') return 'payroll';
  if (
    [
      'resource_share',
      'portal_invitation',
      'auto_reply',
      'ticket_reply',
      'ticket_assigned',
      'customer_replied',
      'ticket_created',
    ].includes(kind)
  )
    return 'tickets';
  if (['task_assigned', 'commitment_changed', 'activity_report', 'daily_report'].includes(kind))
    return 'tasks';
  if (['contract_renewal', 'next_step_due', 'opportunity_stale', 'contract_email'].includes(kind))
    return 'crm';
  return null;
}
export interface QueueEmailInput {
  sourceModule?: WorkspaceModule;
  sender?: SenderRole;
  cc?: string[];
  kind: OutboxKind;
  to: string;
  subject: string;
  text: string;
  html?: string;
  signedCopyRequestId?: Types.ObjectId;
  messageId?: string | null;
  outboxId?: Types.ObjectId;
  inReplyTo?: string | null;
  references?: string[];
  ticketMessageId?: Types.ObjectId | string | null;
  /** Files already in storage to send with the mail, for example a generated report. */
  attachments?: { fileName: string; contentType: string; storageKey: string }[];
  /** Gives attachments saved just after a reply time to land before the email goes. */
  delaySeconds?: number;
}

/**
 * Queues an email when the tenant's settings allow that kind. Returns false, and queues nothing,
 * when sending is off, the kind is switched off, or the address is not usable.
 */
export async function queueEmail(
  input: QueueEmailInput,
  session?: ClientSession,
): Promise<boolean> {
  const { tenantId } = getContext();
  const sourceModule = input.sourceModule ?? mailModule(input.kind);
  if (sourceModule && !(await moduleAvailable(sourceModule, String(tenantId)))) return false;
  const settings = await settingsFor(tenantId);
  if (!settings?.outbound?.enabled) return false;

  const to = input.to.trim().toLowerCase();
  if (!isEmailAddress(to)) return false;

  const allowed: Record<OutboxKind, boolean> = {
    payroll_paid: true,
    trial_registration: true,
    portal_invitation: true,
    resource_share: true,
    auto_reply: settings.customer?.autoReplyEnabled ?? false,
    ticket_reply: settings.customer?.emailPublicReplies ?? true,
    ticket_assigned: settings.staff?.ticketAssigned ?? true,
    customer_replied: settings.staff?.customerReplied ?? true,
    task_review_requested: true,
    commitment_changed: true,
    task_assigned: true,
    mentioned: true,
    contract_renewal: settings.staff?.contractRenewal ?? true,
    next_step_due: settings.staff?.nextStepDue ?? true,
    opportunity_stale: settings.staff?.opportunityStale ?? true,
    // A person pressed Send on a contract: that choice is the permission.
    contract_email: true,
    // A person pressed Share: that choice is the permission.
    activity_report: true,
    // The worker only queues these when the daily report is switched on in Setup.
    daily_report: true,
    ticket_created: (settings.staff?.ticketCreated ?? 'admins') !== 'off',
    // The account holder was told their password changed; like a reset link, not switchable.
    password_set_by_admin: true,
    // A password link is the account's own security, so no setting switches it off.
    password_reset: true,
    test: true,
  };
  if (!allowed[input.kind]) return false;

  const message = {
    tenantId,
    kind: input.kind,
    sourceModule,
    sender: input.sender ?? null,
    to,
    cc: [...new Set((input.cc ?? []).map((email) => email.trim().toLowerCase()))].filter(
      (email) => email !== to && isEmailAddress(email),
    ),
    subject: input.subject,
    text: input.text,
    html: input.html ?? null,
    signedCopyRequestId: input.signedCopyRequestId ?? null,
    messageId: input.messageId ?? null,
    inReplyTo: input.inReplyTo ?? null,
    references: input.references ?? [],
    ticketMessageId: input.ticketMessageId
      ? new Types.ObjectId(String(input.ticketMessageId))
      : null,
    attachments: input.attachments ?? [],
    sendAfter: new Date(Date.now() + (input.delaySeconds ?? 0) * 1000),
  };

  if (input.outboxId) {
    await EmailOutboxModel.updateOne(
      { _id: input.outboxId, tenantId },
      { $setOnInsert: message },
      { session, upsert: true, timestamps: { createdAt: true, updatedAt: false } },
    );
  } else {
    await EmailOutboxModel.create([message], { session });
  }

  return true;
}

/** Configuration check only; does not contact SMTP or send a test message. */
export async function registrationSenderReady(tenantId: string): Promise<boolean> {
  const settings = await settingsFor(tenantId);
  if (!settings?.outbound?.enabled) return false;
  const identity = identityFor(settings, 'admin');
  const connection =
    identity.account === 'standard' ? settings.outbound : settings.senders?.[identity.account];
  const address = settings.senders?.admin?.fromAddress || settings.outbound.fromAddress;
  return Boolean(
    connection?.host &&
    address &&
    isEmailAddress(address) &&
    (!connection.username || connection.passwordSealed),
  );
}

/** Whether a public reply on a ticket will be emailed, so the reply box can say so. */
export async function publicRepliesAreEmailed(): Promise<boolean> {
  const settings = await settingsFor(getContext().tenantId);
  return Boolean(settings?.outbound?.enabled && (settings.customer?.emailPublicReplies ?? true));
}

/** Addresses that are ours, so our own mail is never imported as a ticket or answered. */
export async function ownEmailAddresses(tenantId: Types.ObjectId | string): Promise<string[]> {
  const settings = await settingsFor(tenantId);
  return [
    settings?.inbound?.username,
    settings?.outbound?.fromAddress,
    settings?.outbound?.username,
  ]
    .filter((value): value is string => Boolean(value && value.includes('@')))
    .map((value) => value.toLowerCase());
}

/** A new auto reply to the same person within this window is skipped, which stops mail loops. */
export async function autoReplySentRecently(to: string): Promise<boolean> {
  const since = new Date(Date.now() - 60 * 60 * 1000);
  return Boolean(
    await EmailOutboxModel.exists({
      tenantId: getContext().tenantId,
      kind: 'auto_reply',
      to: to.toLowerCase(),
      createdAt: { $gte: since },
    }),
  );
}

/**
 * Alerts staff through the email outbox, with an in-app inbox for task and mention events.
 * Task assignments and mentions opt into self-notifications; legacy ticket behaviour is retained.
 */
export async function alertStaff(
  kind: StaffAlert,
  userId: Types.ObjectId | string | null | undefined,
  subject: string,
  lines: string[],
  /**
   * For news that did not come from the person acting: an email ticket is created in the name of
   * the administrator who turned intake on, and they still need to hear about it.
   */
  options: { evenIfSelf?: boolean; sourceModule?: WorkspaceModule; url?: string } = {},
): Promise<void> {
  if (!userId) return;
  const context = getContext();
  if (!options.evenIfSelf && String(userId) === String(context.userId)) return;

  const user = await UserModel.findOne({ _id: userId, tenantId: context.tenantId }).select(
    'email name',
  );
  if (!user) return;
  if (['task_assigned', 'commitment_changed', 'mentioned'].includes(kind)) {
    const link = options.url ?? lines.find((line) => /^https?:\/\//.test(line));
    const parsed = link ? new URL(link, appBaseUrl()) : null;
    const taskLink = lines.find((line) => /^https?:\/\/[^\s]+\/tasks\/[a-f\d]{24}/i.test(line));
    const taskId = taskLink ? /\/tasks\/([a-f\d]{24})/i.exec(taskLink)?.[1] : null;
    await StaffNotificationModel.create({
      tenantId: context.tenantId,
      userId,
      title: subject,
      body: lines.filter((line) => line && line !== link).join('\n'),
      url: parsed ? parsed.pathname + parsed.search : '/team/overview',
      sourceModule: options.sourceModule ?? mailModule(kind),
      taskId: taskId ?? null,
    });
  }
  if (!user.email) return;

  await queueEmail({
    kind,
    sourceModule: options.sourceModule,
    to: user.email,
    subject,
    text: [
      `Hello ${user.name},`,
      '',
      ...lines,
      '',
      'This is an automatic message from Worktello.',
    ].join('\n'),
  });
}

/**
 * Who hears about a new ticket, per Setup, Email: administrators only, or everyone who works the
 * whole desk (ticket.read.all), since an agent limited to their own tickets could not open it.
 */
export async function newTicketAlertRecipients(): Promise<Types.ObjectId[]> {
  const { tenantId } = getContext();
  const settings = await settingsFor(tenantId);
  const mode = (settings?.staff?.ticketCreated as NewTicketAlert | undefined) ?? 'admins';
  if (mode === 'off' || !settings?.outbound?.enabled) return [];

  const staff = await UserModel.find({
    tenantId,
    status: 'active',
    deletedAt: null,
    role: { $in: [...STAFF_ROLES] },
  }).select('role permissionGrants permissionDenials');

  return staff
    .filter((user) =>
      mode === 'admins'
        ? user.role === 'tenant_admin' || user.role === 'platform_admin'
        : permissionsFor({
            role: user.role as Role,
            permissionGrants: user.permissionGrants,
            permissionDenials: user.permissionDenials,
          }).has('ticket.read.all'),
    )
    .map((user) => user._id);
}

/** Adds the attachments of a ticket reply to its queued email once they are stored. */
export async function attachFilesToQueuedEmail(
  ticketMessageId: Types.ObjectId | string,
  files: { fileName: string; contentType: string; storageKey: string }[],
): Promise<void> {
  if (files.length === 0) return;
  await EmailOutboxModel.updateMany(
    { tenantId: getContext().tenantId, ticketMessageId, status: 'pending' },
    { $push: { attachments: { $each: files } } },
  );
}

/* ------------------------------------------------------------------------------------------------
 * Delivery. Runs in the email worker, outside any request, so it scopes by tenant explicitly.
 * ---------------------------------------------------------------------------------------------- */

type SettingsDocument = NonNullable<Awaited<ReturnType<typeof settingsFor>>>;

interface Identity {
  /** Which account's connection sends it: its own, or the standard one. */
  account: SenderRole;
  from: string;
}

function header(name: string | null | undefined, address: string): string {
  return name ? `"${name.replace(/"/g, '')}" <${address}>` : address;
}

/**
 * The sender for a role. A role with no address of its own yet falls back to the standard account,
 * so setting up Alert and Admin is optional and nothing stops sending meanwhile.
 */
function identityFor(settings: SettingsDocument, role: SenderRole): Identity {
  const outbound = settings.outbound!;
  const sender = role === 'standard' ? null : settings.senders?.[role];
  if (!sender?.fromAddress) {
    return { account: 'standard', from: header(outbound.fromName, outbound.fromAddress!) };
  }
  return {
    account: sender.ownAccount ? role : 'standard',
    from: header(sender.fromName, sender.fromAddress),
  };
}

function transportFor(settings: SettingsDocument, account: SenderRole): Transporter {
  const connection =
    account === 'standard' ? settings.outbound! : (settings.senders?.[account] as StoredSender);
  const password = openSecret(connection.passwordSealed ?? null);
  return nodemailer.createTransport({
    host: connection.host ?? '',
    port: connection.port ?? 465,
    secure: connection.secure ?? true,
    auth: connection.username ? { user: connection.username, pass: password ?? '' } : undefined,
    connectionTimeout: 20_000,
    greetingTimeout: 20_000,
  });
}

/** Where a sending error is shown in Setup, Email: on the account that failed. */
function errorField(account: SenderRole): string {
  return account === 'standard' ? 'outbound.lastError' : `senders.${account}.lastError`;
}

/** Sends due email, a batch at a time. Returns how many were sent. */
export async function deliverQueuedEmail(limit = 20): Promise<number> {
  await connectToDatabase();

  // A worker that died mid send leaves rows in "sending"; hand them back after ten minutes.
  await EmailOutboxModel.updateMany(
    { status: 'sending', updatedAt: { $lt: new Date(Date.now() - 10 * 60 * 1000) } },
    { $set: { status: 'pending' } },
  );

  let sent = 0;
  const transports = new Map<string, Transporter>();

  for (let index = 0; index < limit; index += 1) {
    const row = await EmailOutboxModel.findOneAndUpdate(
      { status: 'pending', sendAfter: { $lte: new Date() } },
      { $set: { status: 'sending' }, $inc: { attempts: 1 } },
      { sort: { sendAfter: 1 }, returnDocument: 'after' },
    ).lean<
      Record<string, unknown> & { _id: Types.ObjectId; tenantId: Types.ObjectId; attempts: number }
    >();
    if (!row) break;

    const sourceModule =
      (row.sourceModule as WorkspaceModule | null) ?? mailModule(String(row.kind));
    const paused = sourceModule
      ? !(await moduleAvailable(sourceModule, String(row.tenantId)))
      : row.kind === 'mentioned' &&
        Object.entries(await workspaceModules(String(row.tenantId))).some(
          ([module, enabled]) => module !== 'payroll' && !enabled,
        );
    if (paused) {
      // Preserve the message and attempt budget; defer so paused tenants cannot starve other mail.
      await EmailOutboxModel.updateOne(
        { _id: row._id, status: 'sending' },
        {
          $set: { status: 'pending', sendAfter: new Date(Date.now() + 60_000) },
          $inc: { attempts: -1 },
        },
      );
      continue;
    }
    const settings = await settingsFor(row.tenantId);
    const role = (row.sender as SenderRole | null) ?? senderRoleFor(row.kind as OutboxKind);
    const identity = settings ? identityFor(settings, role) : null;
    try {
      if (!settings?.outbound?.enabled || !identity)
        throw new Error('Sending email is turned off in Setup, Email.');

      const key = `${String(row.tenantId)}:${identity.account}`;
      const transport = transports.get(key) ?? transportFor(settings, identity.account);
      transports.set(key, transport);

      const stored =
        (row.attachments as
          { fileName: string; contentType: string; storageKey: string }[] | undefined) ?? [];
      const attachments = await Promise.all(
        stored.map(async (file) => ({
          filename: file.fileName,
          contentType: file.contentType,
          content: await fileStorage().get(file.storageKey),
        })),
      );

      await transport.sendMail({
        from: identity.from,
        to: String(row.to),
        cc: (row.cc as string[] | undefined)?.length ? (row.cc as string[]) : undefined,
        subject: String(row.subject),
        text: String(row.text),
        html: typeof row.html === 'string' ? row.html : undefined,
        messageId: (row.messageId as string | null) ?? undefined,
        inReplyTo: (row.inReplyTo as string | null) ?? undefined,
        references: (row.references as string[] | undefined)?.length
          ? (row.references as string[])
          : undefined,
        headers: row.kind === 'auto_reply' ? { 'Auto-Submitted': 'auto-replied' } : undefined,
        attachments,
      });

      await EmailOutboxModel.updateOne(
        { _id: row._id },
        { $set: { status: 'sent', sentAt: new Date(), lastError: null } },
      );
      await EmailSettingsModel.updateOne(
        { _id: settings._id },
        { $set: { [errorField(identity.account)]: null } },
      );
      sent += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const giveUp = row.attempts >= MAX_ATTEMPTS;
      await EmailOutboxModel.updateOne(
        { _id: row._id },
        {
          $set: {
            status: giveUp ? 'failed' : 'pending',
            lastError: message,
            // Back off: 2, 4, 8, 16 minutes.
            sendAfter: new Date(Date.now() + 2 ** row.attempts * 60 * 1000),
          },
        },
      );
      if (settings && identity) {
        await EmailSettingsModel.updateOne(
          { _id: settings._id },
          { $set: { [errorField(identity.account)]: message } },
        );
      }
    }
  }

  for (const transport of transports.values()) transport.close();
  return sent;
}

/* ------------------------------------------------------------------------------------------------
 * The support mailbox, for the email worker.
 * ---------------------------------------------------------------------------------------------- */

export interface MailboxConfig {
  settingsId: Types.ObjectId;
  tenantId: Types.ObjectId;
  actorUserId: Types.ObjectId;
  queueId: Types.ObjectId;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  lastUid: number | null;
  retryUid: number | null;
  retryAttempts: number;
  /** Changes whenever the settings are saved, so the worker knows to reconnect. */
  version: string;
}

/** Every tenant with mailbox intake switched on and complete. */
export async function enabledMailboxes(): Promise<MailboxConfig[]> {
  await connectToDatabase();
  const found = await EmailSettingsModel.find({ 'inbound.enabled': true });
  const configs: MailboxConfig[] = [];

  for (const settings of found) {
    if (!(await moduleAvailable('tickets', String(settings.tenantId)))) continue;
    const inbound = settings.inbound!;
    if (!inbound.host || !inbound.username || !inbound.queueId || !inbound.actorUserId) continue;
    let password: string | null = null;
    try {
      password = openSecret(inbound.passwordSealed);
    } catch (error) {
      await recordMailboxProgress(settings._id, {
        lastError: error instanceof Error ? error.message : String(error),
      });
      continue;
    }
    if (!password) continue;

    configs.push({
      settingsId: settings._id,
      tenantId: settings.tenantId,
      actorUserId: inbound.actorUserId,
      queueId: inbound.queueId,
      host: inbound.host,
      port: inbound.port ?? 993,
      secure: inbound.secure ?? true,
      username: inbound.username,
      password,
      lastUid: inbound.lastUid ?? null,
      retryUid: inbound.retryUid ?? null,
      retryAttempts: inbound.retryAttempts ?? 0,
      version: `${settings.updatedAt?.getTime() ?? 0}`,
    });
  }

  return configs;
}

export async function mailboxConfig(settingsId: Types.ObjectId): Promise<MailboxConfig | null> {
  return (
    (await enabledMailboxes()).find((config) => String(config.settingsId) === String(settingsId)) ??
    null
  );
}

export async function recordMailboxProgress(
  settingsId: Types.ObjectId,
  patch: Partial<{
    lastUid: number;
    retryUid: number | null;
    retryAttempts: number;
    lastCheckedAt: Date;
    lastError: string | null;
  }>,
): Promise<void> {
  const set: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(patch)) set[`inbound.${field}`] = value;
  // updateOne, not save: the worker's bookkeeping must not bump updatedAt, which would make it
  // think the settings changed and reconnect after every message.
  await EmailSettingsModel.updateOne({ _id: settingsId }, { $set: set }, { timestamps: false });
}

/* ------------------------------------------------------------------------------------------------
 * Tests from the Setup screen. These talk to the servers directly, so a mistake shows at once.
 * ---------------------------------------------------------------------------------------------- */

export async function testMailboxConnection(): Promise<string> {
  const settings = await settingsDocument();
  const inbound = settings.inbound!;
  if (!inbound.host || !inbound.username)
    throw new Error('Save the mailbox server and username first.');

  const client = new ImapFlow({
    host: inbound.host,
    port: inbound.port ?? 993,
    secure: inbound.secure ?? true,
    auth: { user: inbound.username, pass: openSecret(inbound.passwordSealed) ?? '' },
    logger: false,
  });

  try {
    await client.connect();
    const status = await client.status('INBOX', { messages: true, unseen: true });
    return `Connected. The inbox holds ${status.messages ?? 0} message(s), ${status.unseen ?? 0} unread. Only mail arriving after intake starts becomes a ticket.`;
  } finally {
    await client.logout().catch(() => undefined);
  }
}

/** Sends a test from one of the three senders, straight away, to the person testing. */
export async function sendTestEmail(role: SenderRole = 'standard'): Promise<string> {
  const settings = await settingsDocument();
  const outbound = settings.outbound!;
  if (!outbound.host || !outbound.fromAddress)
    throw new Error('Save the standard SMTP server and From address first.');

  const context = getContext();
  const user = await UserModel.findOne({ _id: context.userId, tenantId: context.tenantId }).select(
    'email',
  );
  if (!user?.email) throw new Error('Your user has no email address to send the test to.');

  const identity = identityFor(settings, role);
  const transport = transportFor(settings, identity.account);
  const label = { standard: 'Standard', alert: 'Alert', admin: 'Admin', contracts: 'Contracts' }[
    role
  ];
  try {
    await transport.sendMail({
      from: identity.from,
      to: user.email,
      subject: `Worktello test email (${label} sender)`,
      text: `This is a test of the ${label} sender from Worktello, Setup, Email. If you can read it, it works.`,
    });
    await EmailSettingsModel.updateOne(
      { _id: settings._id },
      { $set: { [errorField(identity.account)]: null } },
    );
    return `Sent from ${identity.from} to ${user.email}.`;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await EmailSettingsModel.updateOne(
      { _id: settings._id },
      { $set: { [errorField(identity.account)]: message } },
    );
    throw new Error(`Sending failed: ${message}`);
  } finally {
    transport.close();
  }
}

/** "Name" <address> of the standard sender, for previews of customer email. */
export async function standardSenderLabel(): Promise<string> {
  const settings = await settingsFor(getContext().tenantId);
  const outbound = settings?.outbound;
  if (!outbound?.fromAddress) return 'The standard sender (not set up yet)';
  return header(outbound.fromName, outbound.fromAddress);
}

/** Only configured sending identities can be selected; arbitrary From spoofing is not allowed. */
export async function contractEmailSenders(): Promise<CustomerReplySender[]> {
  const configured = await customerReplySenders();
  const settings = await settingsFor(getContext().tenantId);
  if (!settings?.outbound?.enabled) return [];
  const sender = settings.senders?.contracts;
  if (sender?.fromAddress)
    configured.unshift({
      role: 'contracts',
      address: sender.fromAddress,
      name: sender.fromName || 'Contracts',
    });
  return configured;
}
