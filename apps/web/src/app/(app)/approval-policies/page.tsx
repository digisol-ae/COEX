import { asUser, requirePermission } from '@/lib/session';
import { approvalPolicyWorkbench } from '@/modules/payroll/services/approval-policy.service';
import { Card, PageHeader } from '@/components/ui';
import { PolicyEditor } from './policy-editor';
export const metadata = { title: 'Approval Policies · Worktello' };
export default async function ApprovalPoliciesPage() {
  const actor = await requirePermission('payroll.settings');
  const data = await asUser(actor, approvalPolicyWorkbench);
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title="Approval Policies"
        description="Choose who decides leave, financial requests and payroll runs, and who acts as backup."
      />
      <p className="text-sm text-[var(--color-ink-muted)]">
        Without an enabled policy, existing HR and named payroll-approver rules apply. Unavailable
        includes suspension, approved leave today, missing capability or a self-approval conflict.
        Pending routes require an explicit refresh when these circumstances change. When payroll
        requires two approvals, both independent named people are required; a backup never reduces
        the quorum.
      </p>
      <Card>
        <div className="space-y-3 p-5">
          <h2 className="font-semibold">Add policy</h2>
          <PolicyEditor people={data.people} teams={data.teams} />
        </div>
      </Card>
      {data.policies.map((policy) => (
        <Card key={`${policy.kind}-${policy.teamId}-${policy.revision}`}>
          <div className="space-y-3 p-5">
            <h2 className="font-semibold">
              {policy.kind.replaceAll('_', ' ')} ·{' '}
              {data.teams.find((team) => team.id === policy.teamId)?.name ?? 'Workspace default'}
            </h2>
            <PolicyEditor policy={policy} people={data.people} teams={data.teams} />
          </div>
        </Card>
      ))}
    </div>
  );
}
