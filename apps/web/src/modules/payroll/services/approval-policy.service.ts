import { Types, type ClientSession } from 'mongoose';
import { z } from 'zod';
import { ApprovalPolicyModel } from '@coex/shared/payroll/approval-policy.model';
import { PAYROLL_MODELS } from '@coex/shared/payroll/models/record.model';
import { decodeMoney } from '@coex/shared/payroll/persistence';
import { RequestRouting } from '@coex/shared/payroll/schemas';
import { Settings } from '@coex/shared/payroll/records';
import { UserModel } from '@coex/shared/core/models/user.model';
import { TeamModel } from '@coex/shared/core/models/team.model';
import { TenantModel } from '@coex/shared/core/models/tenant.model';
import { permissionsFor, STAFF_ROLES } from '@coex/shared/core/permissions';
import { repository } from '@/lib/repository';
import { getContext } from '@/lib/tenant-context';
import { connectToDatabase } from '@/lib/db';
import { assertModuleAccess } from '@/modules/core/services/module-access.service';
import { recordAudit } from '@/modules/core/services/audit.service';

export const POLICY_KINDS = ['leave', 'loan', 'reimbursement', 'payroll_run'] as const;
export type PolicyKind = (typeof POLICY_KINDS)[number];
export type Routing = z.infer<typeof RequestRouting>;
const oid = z
  .string()
  .regex(/^[a-f\d]{24}$/i)
  .transform((value) => new Types.ObjectId(value).toHexString());
const records = (kind: keyof typeof PAYROLL_MODELS) => repository(PAYROLL_MODELS[kind]);
export async function policyActor(manage = false) {
  await connectToDatabase();
  await assertModuleAccess('payroll');
  const actor = await repository(UserModel).findById(getContext().userId);
  if (
    !actor ||
    actor.status !== 'active' ||
    actor.mustChangePassword ||
    actor.role === 'client_contact' ||
    !permissionsFor(actor).has(manage ? 'payroll.settings' : 'payroll.read.own')
  )
    throw new Error('Approval policy access denied.');
  return actor;
}
async function config(session?: ClientSession) {
  const row = await records('settings').findOne({ key: 'settings' }, { session });
  if (!row) throw new Error('Initialize payroll first.');
  return Settings.parse(decodeMoney(row.data));
}
async function today() {
  const tenant = await TenantModel.findById(getContext().tenantId).select('timezone');
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tenant?.timezone ?? 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
async function eligible(
  kind: PolicyKind,
  userId: string,
  session?: ClientSession,
  availability = true,
) {
  const person = await repository(UserModel).findOne(
    { _id: userId, role: { $in: [...STAFF_ROLES] }, status: 'active', mustChangePassword: false },
    { session },
  );
  if (!person) return null;
  const permissions = permissionsFor(person);
  if (!permissions.has('payroll.read.own')) return null;
  if ((kind === 'loan' || kind === 'reimbursement') && !permissions.has('payroll.manage'))
    return null;
  if (
    kind === 'payroll_run' &&
    (!permissions.has('payroll.approve') ||
      !(await config(session)).approverUserIds.includes(userId))
  )
    return null;
  if (availability) {
    const employee = await records('employee').findOne({ userId }, { session });
    if (employee) {
      const day = await today();
      if (
        await records('leave').findOne(
          {
            employeeId: String(employee._id),
            status: 'approved',
            'data.from': { $lte: day },
            'data.to': { $gte: day },
          },
          { session },
        )
      )
        return null;
    }
  }
  return person;
}
export async function resolveApprovalRouting(
  kind: PolicyKind,
  subjectUserId: string | undefined,
  excludedUserIds: string[],
  session?: ClientSession,
) {
  let teamId: string | undefined;
  if (kind !== 'payroll_run' && subjectUserId) {
    const subject = await repository(UserModel).findById(subjectUserId, { session });
    const teams = await repository(TeamModel).find(
      {
        status: 'active',
        $and: [
          { $or: [{ endDate: '' }, { endDate: null }, { endDate: { $gte: await today() } }] },
          {
            $or: [
              { memberIds: subjectUserId },
              { captainIds: subjectUserId },
              { managerIds: subjectUserId },
            ],
          },
        ],
      },
      { session },
    );
    const primary = subject?.primaryTeamId
      ? teams.find((team) => String(team._id) === String(subject.primaryTeamId))
      : undefined;
    if (primary) teamId = String(primary._id);
    else if (teams.length === 1) teamId = String(teams[0]._id);
    else if (
      teams.length > 1 &&
      (await repository(ApprovalPolicyModel).findOne(
        { kind, enabled: true, teamId: { $in: teams.map((team) => team._id) } },
        { session },
      ))
    )
      throw new Error(
        'Ask an administrator to set the employee’s primary team before routing this request.',
      );
  }
  const policy =
    (teamId
      ? await repository(ApprovalPolicyModel).findOne(
          { kind, scopeKey: teamId, enabled: true },
          { session },
        )
      : null) ??
    (await repository(ApprovalPolicyModel).findOne(
      { kind, scopeKey: 'workspace', enabled: true },
      { session },
    ));
  if (!policy) return null;
  const choices: { id: string; route: 'primary' | 'backup' }[] = [];
  for (const [route, value] of [
    ['primary', policy.primaryUserId],
    ['backup', policy.backupUserId],
  ] as const) {
    const userId = String(value ?? '');
    if (value && !excludedUserIds.includes(userId) && (await eligible(kind, userId, session)))
      choices.push({ id: userId, route });
  }
  const quorum = kind === 'payroll_run' ? (await config(session)).requiredApprovals : 1;
  const allowedIds =
    quorum === 2
      ? choices.length === 2
        ? choices.map((choice) => choice.id)
        : []
      : choices.slice(0, 1).map((choice) => choice.id);
  const snapshot: Routing = {
    policyId: String(policy._id),
    policyRevision: policy.revision,
    teamId: policy.teamId ? String(policy.teamId) : undefined,
    assignedUserId: allowedIds[0],
    route: allowedIds.length ? choices[0].route : 'blocked',
    excludedUserIds: [...new Set(excludedUserIds)],
  };
  return { snapshot, allowedIds };
}
export async function saveApprovalPolicy(input: unknown) {
  await policyActor(true);
  const data = z
    .object({
      kind: z.enum(POLICY_KINDS),
      teamId: z.union([oid, z.literal('')]).default(''),
      primaryUserId: oid,
      backupUserId: z.union([oid, z.literal('')]).default(''),
      enabled: z.boolean(),
      revision: z.number().int().nonnegative().optional(),
    })
    .parse(input);
  if (data.primaryUserId === data.backupUserId)
    throw new Error('Primary and backup must be different people.');
  if (data.kind === 'payroll_run' && data.teamId)
    throw new Error('Payroll-run policies apply to the workspace.');
  const db = await connectToDatabase();
  await db.connection.transaction(async (session) => {
    if (
      !(await records('settings').updateOne(
        { key: 'settings' },
        { $inc: { mutexRevision: 1 } },
        { session },
      ))
    )
      throw new Error('Initialize payroll first.');
    if (
      data.teamId &&
      !(await repository(TeamModel).findOne({ _id: data.teamId, status: 'active' }, { session }))
    )
      throw new Error('Choose an active team from this workspace.');
    for (const userId of [data.primaryUserId, data.backupUserId].filter(Boolean))
      if (!(await eligible(data.kind, userId, session, false)))
        throw new Error(
          'Choose active, authorized approvers. Financial requests require HR access; payroll runs require named payroll approvers.',
        );
    if (
      data.kind === 'payroll_run' &&
      (await config(session)).requiredApprovals === 2 &&
      !data.backupUserId
    )
      throw new Error('Two required approvals need two independent named approvers.');
    const scopeKey = data.teamId || 'workspace';
    const old = await repository(ApprovalPolicyModel).findOne(
      { kind: data.kind, scopeKey },
      { session },
    );
    if ((old && old.revision !== data.revision) || (!old && data.revision !== undefined))
      throw new Error('This policy changed. Reload before saving.');
    const payload = {
      kind: data.kind,
      scopeKey,
      teamId: data.teamId ? new Types.ObjectId(data.teamId) : null,
      primaryUserId: new Types.ObjectId(data.primaryUserId),
      backupUserId: data.backupUserId ? new Types.ObjectId(data.backupUserId) : null,
      enabled: data.enabled,
    };
    const saved = old
      ? await repository(ApprovalPolicyModel).updateOne(
          { _id: old._id, revision: data.revision },
          { $set: payload, $inc: { revision: 1 } },
          { session },
        )
      : await repository(ApprovalPolicyModel).create(payload, { session });
    if (!saved) throw new Error('This policy changed. Reload before saving.');
    await recordAudit(
      {
        action: 'payroll.approval_policy.saved',
        entityType: 'ApprovalPolicy',
        entityId: saved._id,
        before: old?.toObject(),
        after: saved.toObject(),
      },
      session,
    );
  });
}
export async function approvalPolicyWorkbench() {
  await policyActor(true);
  const [policies, people, teams] = await Promise.all([
    repository(ApprovalPolicyModel).find().sort({ kind: 1 }),
    repository(UserModel)
      .find({ role: { $in: [...STAFF_ROLES] }, status: 'active', mustChangePassword: false })
      .select('name')
      .sort({ name: 1 }),
    repository(TeamModel).find({ status: 'active' }).select('name').sort({ name: 1 }),
  ]);
  return {
    policies: policies.map((policy) => ({
      kind: policy.kind,
      teamId: policy.teamId ? String(policy.teamId) : '',
      primaryUserId: String(policy.primaryUserId),
      backupUserId: policy.backupUserId ? String(policy.backupUserId) : '',
      enabled: policy.enabled,
      revision: policy.revision,
    })),
    people: people.map((person) => ({ id: String(person._id), name: person.name })),
    teams: teams.map((team) => ({ id: String(team._id), name: team.name })),
  };
}
export async function assertRoutedDecision(
  kind: 'leave' | 'loan' | 'reimbursement',
  data: Record<string, unknown>,
  subjectUserId: string | undefined,
  session: ClientSession,
) {
  const actor = await policyActor();
  const routing = data.approvalRouting ? RequestRouting.parse(data.approvalRouting) : null;
  if (!routing) {
    if (!permissionsFor(actor).has('payroll.manage'))
      throw new Error('HR approval access is required for this legacy request.');
    return;
  }
  const live = await resolveApprovalRouting(kind, subjectUserId, routing.excludedUserIds, session);
  if (
    !live ||
    live.snapshot.policyId !== routing.policyId ||
    live.snapshot.policyRevision !== routing.policyRevision ||
    live.snapshot.assignedUserId !== routing.assignedUserId ||
    String(actor._id) !== live.snapshot.assignedUserId
  )
    throw new Error(
      'The assigned approver or policy changed. Refresh approval routing before deciding.',
    );
}
export async function routedRequestDetails(
  kind: 'leave' | 'loan' | 'reimbursement',
  recordId: string,
) {
  const actor = await policyActor();
  oid.parse(recordId);
  const row = await records(kind).findById(recordId);
  if (!row) return null;
  const data = decodeMoney(row.data) as Record<string, unknown>;
  const employee = await records('employee').findById(String(row.employeeId));
  const isHR = permissionsFor(actor).has('payroll.manage');
  const isOwner = employee?.userId === String(actor._id);
  const routing = data.approvalRouting ? RequestRouting.parse(data.approvalRouting) : null;
  if (!isHR && !isOwner && routing?.assignedUserId !== String(actor._id)) return null;
  // Deliberate projection: scoped leave approvers receive no salary, banking or private leave reason.
  return {
    id: recordId,
    kind,
    version: row.version,
    status: row.status,
    employeeName: String(employee?.data.name ?? 'Team member'),
    from: String(data.from ?? ''),
    to: String(data.to ?? ''),
    amount: kind === 'leave' ? undefined : Number(data.principal ?? data.amount),
    category: String(data.category ?? data.kind ?? data.typeCode ?? ''),
    coverName: String(data.coverName ?? ''),
    coverStatus: String(data.coverStatus ?? ''),
    handoverNotes: String(data.handoverNotes ?? ''),
    emergencyRequested: Boolean(data.emergencyRequested),
    routing,
    canRefresh: isHR || isOwner,
    canDecide:
      (routing ? routing.assignedUserId === String(actor._id) : isHR) &&
      !isOwner &&
      ['pending', 'requested', 'submitted'].includes(row.status),
  };
}
export async function assignedPayrollRequests() {
  const actor = await policyActor();
  const manage = permissionsFor(actor).has('payroll.manage');
  const result = [];
  for (const kind of ['leave', 'loan', 'reimbursement'] as const) {
    const rows = await records(kind)
      .find({
        status: { $in: ['pending', 'requested', 'submitted'] },
        $or: [
          { 'data.approvalRouting.assignedUserId': String(actor._id) },
          ...(manage ? [{ 'data.approvalRouting': { $exists: true } }] : []),
        ],
      })
      .select('_id');
    for (const row of rows) {
      const detail = await routedRequestDetails(kind, String(row._id));
      if (detail) result.push(detail);
    }
  }
  return result;
}
