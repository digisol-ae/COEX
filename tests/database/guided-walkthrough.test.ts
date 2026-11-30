import { beforeAll, beforeEach, afterAll, describe, expect, it } from 'vitest';
import { connectForTests, clearDatabase, disconnectFromTests } from '../setup';
import { runWithContext, type RequestContext } from '@/lib/tenant-context';
import { TenantModel } from '@coex/shared/core/models/tenant.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import {
  GuidedWalkthroughModel,
  GuidedWalkthroughProgressModel,
  GuidedWalkthroughSettingModel,
} from '@coex/shared/core/models/guided-walkthrough.model';
import {
  listMyWalkthroughs,
  saveWalkthroughProgress,
  walkthroughManagement,
  saveWalkthroughDraft,
  publishWalkthrough,
  setWalkthroughEnabled,
} from '@/modules/tutorials/walkthrough.service';
import { WALKTHROUGH_DEFAULTS } from '@/modules/tutorials/walkthrough-definitions';

let owner: RequestContext, member: RequestContext, other: RequestContext, admin: RequestContext;
const as = <T>(context: RequestContext, work: () => T) => runWithContext(context, work);
async function grant(...permissions: string[]) {
  await UserModel.updateOne({ _id: member.userId }, { $set: { permissionGrants: permissions } });
}
async function save(status: 'active' | 'skipped' | 'completed' = 'active') {
  const tour = (await as(member, listMyWalkthroughs))[0];
  await as(member, () =>
    saveWalkthroughProgress({
      id: tour.id,
      version: tour.version,
      step: tour.steps[0].target,
      status,
    }),
  );
}
beforeAll(() => connectForTests('guided_walkthrough'));
beforeEach(async () => {
  await clearDatabase();
  const tenant = await TenantModel.create({
    name: 'Workspace',
    slug: 'workspace',
    modules: { payroll: true },
  });
  const foreign = await TenantModel.create({
    name: 'Other',
    slug: 'other',
    modules: { payroll: true },
  });
  async function user(
    name: string,
    role: 'platform_admin' | 'tenant_admin' | 'agent',
    tenantId = tenant._id,
  ): Promise<RequestContext> {
    const row = await UserModel.create({ tenantId, name, email: `${name}@example.test`, role });
    return { tenantId, userId: row._id, isPlatformAdmin: role === 'platform_admin' };
  }
  owner = await user('owner', 'platform_admin');
  member = await user('member', 'agent');
  admin = await user('admin', 'tenant_admin');
  other = await user('foreign', 'platform_admin', foreign._id);
});
afterAll(disconnectFromTests);
describe('module guided walkthroughs', () => {
  it('excludes My Pay-only users and users without Payroll roles', async () => {
    expect(await as(member, listMyWalkthroughs)).toEqual([]);
    await grant('payroll.read.own');
    expect(await as(member, listMyWalkthroughs)).toEqual([]);
    await grant('payroll.read.all');
    expect(await as(member, listMyWalkthroughs)).toEqual([]);
  });
  it.each([
    ['payroll.manage', 'payroll-hr'],
    ['payroll.approve', 'payroll-approver'],
    ['payroll.pay', 'payroll-accounts'],
  ])('selects the actual %s audience', async (permission, id) => {
    await grant(permission);
    const tours = await as(member, listMyWalkthroughs);
    expect(tours.map((t) => t.id)).toEqual([id]);
    expect(tours[0].progress).toBeNull();
    expect(tours[0].steps.length).toBeGreaterThan(3);
  });
  it('supports combined roles and never infers roles from an ordinary workspace admin title', async () => {
    await grant('payroll.manage', 'payroll.approve', 'payroll.pay');
    expect(await as(member, listMyWalkthroughs)).toHaveLength(3);
    expect(await as(admin, listMyWalkthroughs)).toEqual([]);
  });
  it('denies inactive, foreign-context and portal actors; honors disabled module and denied permissions', async () => {
    await grant('payroll.manage');
    await UserModel.updateOne({ _id: member.userId }, { $set: { status: 'suspended' } });
    await expect(as(member, listMyWalkthroughs)).rejects.toThrow('access denied');
    await UserModel.updateOne(
      { _id: member.userId },
      { $set: { status: 'active', role: 'client_contact' } },
    );
    await expect(as(member, listMyWalkthroughs)).rejects.toThrow('access denied');
    await UserModel.updateOne({ _id: member.userId }, { $set: { role: 'agent' } });
    await expect(as({ ...member, tenantId: other.tenantId }, listMyWalkthroughs)).rejects.toThrow(
      'access denied',
    );
    await TenantModel.updateOne({ _id: member.tenantId }, { $set: { 'modules.payroll': false } });
    expect(await as(member, listMyWalkthroughs)).toEqual([]);
    await TenantModel.updateOne({ _id: member.tenantId }, { $set: { 'modules.payroll': true } });
    await UserModel.updateOne(
      { _id: member.userId },
      { $set: { permissionDenials: ['payroll.manage'] } },
    );
    expect(await as(member, listMyWalkthroughs)).toEqual([]);
  });
  it('persists separate progress and skip/finish per account and walkthrough, including restart from step one', async () => {
    await grant('payroll.manage', 'payroll.pay');
    await save('skipped');
    expect((await as(member, listMyWalkthroughs))[0].progress?.status).toBe('skipped');
    expect((await as(member, listMyWalkthroughs))[1].progress).toBeNull();
    expect((await as(owner, listMyWalkthroughs))[0].progress).toBeNull();
    await save('active');
    await save('completed');
    expect((await as(member, listMyWalkthroughs))[0].progress?.status).toBe('completed');
    await save('active');
    expect((await as(member, listMyWalkthroughs))[0].progress?.step).toBe('employeesNav');
    expect(await GuidedWalkthroughProgressModel.countDocuments()).toBe(1);
  });
  it('enforces workspace-only availability and actual administrator role rather than permission override', async () => {
    await grant('payroll.manage');
    await as(admin, () => setWalkthroughEnabled('payroll-hr', false));
    expect(await as(member, listMyWalkthroughs)).toEqual([]);
    expect((await as(other, listMyWalkthroughs)).some((t) => t.id === 'payroll-hr')).toBe(true);
    await grant('payroll.manage', 'tenant.manage');
    await expect(as(member, () => setWalkthroughEnabled('payroll-hr', true))).rejects.toThrow(
      'administrators',
    );
    expect((await as(admin, walkthroughManagement)).canEdit).toBe(false);
  });
  it('keeps drafts private until publication and blocks workspace admins from editing standard content', async () => {
    await grant('payroll.manage');
    const content = structuredClone(WALKTHROUGH_DEFAULTS['payroll-hr']);
    content.steps[0].body = 'Updated instruction';
    await expect(as(admin, () => saveWalkthroughDraft('payroll-hr', content, 0))).rejects.toThrow(
      'platform owner',
    );
    await expect(
      as({ ...admin, isPlatformAdmin: true }, () => saveWalkthroughDraft('payroll-hr', content, 0)),
    ).rejects.toThrow('platform owner');
    await as(owner, () => saveWalkthroughDraft('payroll-hr', content, 0));
    expect((await as(member, listMyWalkthroughs))[0].steps[0].body).not.toBe('Updated instruction');
    expect((await as(admin, walkthroughManagement)).entries[0].draft.steps[0].body).not.toBe(
      'Updated instruction',
    );
    expect((await as(owner, walkthroughManagement)).entries[0].draft.steps[0].body).toBe(
      'Updated instruction',
    );
    await as(owner, () => publishWalkthrough('payroll-hr', 1, false));
    expect((await as(member, listMyWalkthroughs))[0].steps[0].body).toBe('Updated instruction');
  });
  it('preserves completion on minor edits and marks major updates without resetting saved status', async () => {
    await grant('payroll.manage');
    await save('completed');
    const content = structuredClone(WALKTHROUGH_DEFAULTS['payroll-hr']);
    await as(owner, () => saveWalkthroughDraft('payroll-hr', content, 0));
    await as(owner, () => publishWalkthrough('payroll-hr', 1, false));
    let tour = (await as(member, listMyWalkthroughs))[0];
    expect(tour.updated).toBe(false);
    expect(tour.progress?.status).toBe('completed');
    await as(owner, () => publishWalkthrough('payroll-hr', 2, true));
    tour = (await as(member, listMyWalkthroughs))[0];
    expect(tour.updated).toBe(true);
    expect(tour.progress?.status).toBe('completed');
    await save('active');
    expect((await as(member, listMyWalkthroughs))[0].updated).toBe(false);
    expect((await GuidedWalkthroughModel.findOne({ key: 'payroll-hr' }))?.history).toHaveLength(2);
  });
  it('rejects stale draft saves, unknown targets, duplicate steps and stale or ineligible progress writes', async () => {
    await grant('payroll.manage');
    const content = structuredClone(WALKTHROUGH_DEFAULTS['payroll-hr']);
    await as(owner, () => saveWalkthroughDraft('payroll-hr', content, 0));
    await expect(as(owner, () => saveWalkthroughDraft('payroll-hr', content, 0))).rejects.toThrow(
      'Draft changed',
    );
    content.steps[0].target = 'arbitrary-selector';
    await expect(as(owner, () => saveWalkthroughDraft('payroll-hr', content, 1))).rejects.toThrow(
      'predefined',
    );
    content.steps[0].target = content.steps[1].target;
    await expect(as(owner, () => saveWalkthroughDraft('payroll-hr', content, 1))).rejects.toThrow(
      'predefined',
    );
    await expect(
      as(member, () =>
        saveWalkthroughProgress({
          id: 'payroll-hr',
          version: 0,
          step: 'employeesNav',
          status: 'active',
        }),
      ),
    ).rejects.toThrow('updated');
    await expect(
      as(member, () =>
        saveWalkthroughProgress({
          id: 'payroll-accounts',
          version: 1,
          step: 'runsNav',
          status: 'active',
        }),
      ),
    ).rejects.toThrow('unavailable');
  });
  it('supports global disabling and audience changes while retaining step permission checks', async () => {
    await grant('payroll.pay');
    const content = structuredClone(WALKTHROUGH_DEFAULTS['payroll-hr']);
    content.audiences = ['accounts'];
    await as(owner, () => saveWalkthroughDraft('payroll-hr', content, 0));
    await as(owner, () => publishWalkthrough('payroll-hr', 1, false));
    const tours = await as(member, listMyWalkthroughs);
    expect(tours[0].steps.some((s) => s.target === 'calculate' || s.target === 'createRun')).toBe(
      false,
    );
    content.enabled = false;
    await as(owner, () => saveWalkthroughDraft('payroll-hr', content, 2));
    await as(owner, () => publishWalkthrough('payroll-hr', 3, false));
    expect((await as(member, listMyWalkthroughs)).map((t) => t.id)).toEqual(['payroll-accounts']);
    expect(await GuidedWalkthroughSettingModel.countDocuments()).toBe(0);
  });
});
