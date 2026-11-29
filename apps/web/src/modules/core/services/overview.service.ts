import { permissionsFor, STAFF_ROLES } from '@coex/shared/core/permissions';
import { UserModel } from '@coex/shared/core/models/user.model';
import { PAYROLL_MODELS } from '@coex/shared/payroll/models/record.model';
import { officeDate } from '@coex/shared/tasks/office-day';
import { connectToDatabase } from '@/lib/db';
import { getContext } from '@/lib/tenant-context';
import { repository } from '@/lib/repository';
import { workspaceModules } from './module-access.service';
import { listTasks } from '@/modules/tasks/services/task.service';
import { loadMyFocus } from '@/modules/tasks/services/desk-focus.service';
import { hasTeamLeadership } from '@/modules/tasks/services/team-scope.service';
import { loadDashboard } from '@/modules/tasks/services/dashboard.service';
import { loadTeamDeskSnapshot } from '@/modules/tickets/services/metrics.service';
import {
  myTaskReviewApprovals,
  myTaskReviewRequests,
  mySubmittedSigningRequests,
} from './request-center.service';
import { myContractSigningRequests } from '@/modules/crm/services/agreement-signature.service';
import { assignedPayrollRequests } from '@/modules/payroll/services/approval-policy.service';
import {
  listPayroll,
  pendingLeaveApprovals,
  pendingLegacyFinanceApprovals,
  myLeaveCoverAssignments,
} from '@/modules/payroll/services/payroll.service';

export type OverviewAction = { id: string; label: string; count: number; href: string };
export async function loadMyOverview() {
  await connectToDatabase();
  const actor = await repository(UserModel).findById(getContext().userId);
  if (
    !actor ||
    actor.status !== 'active' ||
    actor.mustChangePassword ||
    actor.role === 'client_contact'
  )
    throw new Error('Overview access denied.');
  const permissions = permissionsFor(actor);
  const modules = await workspaceModules();
  const tasksAllowed = modules.tasks && permissions.has('task.read.own');
  const crmAllowed = modules.crm && permissions.has('contract.read');
  const payrollOwn = modules.payroll && permissions.has('payroll.read.own');
  const hr = modules.payroll && permissions.has('payroll.manage');
  const accounts = modules.payroll && permissions.has('payroll.pay');
  const payrollApprover = modules.payroll && permissions.has('payroll.approve');
  const admin =
    ['platform_admin', 'tenant_admin'].includes(actor.role) && permissions.has('user.manage');
  const leadership = tasksAllowed && (await hasTeamLeadership());
  const taskReporting = tasksAllowed && (permissions.has('task.read.all') || leadership);
  const supportReporting = modules.tickets && permissions.has('ticket.read.all');
  const [
    ownTasks,
    focus,
    team,
    support,
    reviews,
    signatures,
    leave,
    routed,
    covers,
    finance,
    submittedTasks,
    submittedContracts,
    submittedPay,
    invitations,
    runCounts,
  ] = await Promise.all([
    tasksAllowed ? listTasks({ assigneeId: String(actor._id) }) : [],
    tasksAllowed ? loadMyFocus() : { tasks: [], projects: [] },
    taskReporting ? loadDashboard({}) : null,
    supportReporting ? loadTeamDeskSnapshot() : null,
    tasksAllowed ? myTaskReviewApprovals() : [],
    crmAllowed ? myContractSigningRequests() : [],
    hr ? pendingLeaveApprovals() : [],
    payrollOwn ? assignedPayrollRequests() : [],
    payrollOwn ? myLeaveCoverAssignments() : [],
    hr ? pendingLegacyFinanceApprovals() : [],
    tasksAllowed ? myTaskReviewRequests() : [],
    crmAllowed ? mySubmittedSigningRequests() : [],
    payrollOwn
      ? Promise.all(
          (['leave', 'loan', 'reimbursement'] as const).map((kind) => listPayroll(kind, true)),
        )
      : [],
    admin ? repository(UserModel).count({ status: 'invited', role: { $in: [...STAFF_ROLES] } }) : 0,
    modules.payroll && permissions.has('payroll.read.all') && (hr || accounts)
      ? Promise.all([
          hr ? repository(PAYROLL_MODELS.run).count({ status: 'draft' }) : 0,
          accounts ? repository(PAYROLL_MODELS.run).count({ status: 'approved' }) : 0,
        ])
      : [0, 0],
  ]);
  const leaveIds = new Set(leave.map((request) => request.id));
  // Match the Approvals inbox: visibility/inspection alone is not a pending decision.
  for (const request of routed.filter((request) => request.kind === 'leave'))
    leaveIds.delete(request.id);
  for (const request of routed.filter((request) => request.kind === 'leave' && request.canDecide))
    leaveIds.add(request.id);
  const actions: OverviewAction[] = [];
  function action(id: string, label: string, count: number, href: string) {
    if (count > 0) actions.push({ id, label, count, href });
  }
  const overdue = ownTasks.filter((task) => task.isOverdue).length;
  const dueToday = ownTasks.filter(
    (task) => task.endAt && officeDate(new Date(task.endAt)) === officeDate(),
  ).length;
  action('my-overdue', 'My overdue tasks', overdue, '/tasks?mine=1&overdue=1');
  if (team) {
    action('team-overdue', 'Team overdue work', team.tiles.overdue, '/team/overview');
    action('team-blocked', 'Team blockers', team.tiles.blocked, '/team/overview');
  }
  if (support)
    action(
      'support-targets',
      'Support requests past target',
      support.breached,
      '/support/tickets?scope=breached',
    );
  action('reviews', 'Tasks awaiting my review', reviews.length, '/approvals#task-reviews');
  action(
    'signatures',
    'Contracts awaiting my signature',
    signatures.length,
    '/approvals#contract-signatures',
  );
  action(
    'leave',
    'Leave requests awaiting my decision',
    leaveIds.size,
    '/approvals#leave-requests',
  );
  action(
    'expenses',
    'Expenses & advances awaiting my decision',
    finance.length +
      routed.filter((request) => request.canDecide && request.kind !== 'leave').length,
    '/approvals#expense-requests',
  );
  action(
    'cover',
    'Cover requests awaiting my response',
    covers.filter((request) => request.canRespond).length,
    '/approvals#cover-requests',
  );
  if (admin) action('invitations', 'Pending member invitations', invitations, '/setup/members');
  const pending =
    submittedTasks.filter((task) => !task.review?.reviewedAt).length +
    submittedContracts.filter(
      (request) => request.status === 'pending' && request.expiresAt > new Date(),
    ).length +
    submittedPay
      .flat()
      .filter((request) => ['pending', 'requested', 'submitted'].includes(String(request.status)))
      .length;
  return {
    name: actor.name,
    actions,
    personal: tasksAllowed
      ? {
          open: ownTasks.length,
          overdue,
          dueToday,
          focus: [
            ...focus.tasks
              .filter((task) => !task.isClosed)
              .map((task) => ({
                id: `task-${task.id}`,
                title: task.title,
                kind: 'Task',
                href: `/tasks/${task.id}`,
              })),
            ...focus.projects.map((project) => ({
              id: `project-${project.id}`,
              title: project.name,
              kind: 'Project',
              href: `/spaces/${project.id}`,
            })),
          ].slice(0, 3),
          focusCount: focus.tasks.filter((task) => !task.isClosed).length + focus.projects.length,
        }
      : null,
    requests:
      tasksAllowed || crmAllowed || payrollOwn ? { pending, href: '/approvals#sent-by-me' } : null,
    team: team
      ? {
          open: team.tiles.open,
          overdue: team.tiles.overdue,
          blocked: team.tiles.blocked,
          projects: team.bySpace.length,
          scoped: !permissions.has('task.read.all'),
        }
      : null,
    support: support
      ? { open: support.open, unassigned: support.unassigned, breached: support.breached }
      : null,
    payroll:
      hr || accounts || payrollApprover
        ? {
            prepare: hr,
            approve: payrollApprover,
            pay: accounts,
            draftRuns: runCounts[0],
            approvedRuns: runCounts[1],
          }
        : null,
    admin: admin ? { invitations } : null,
  };
}
export type MyOverview = Awaited<ReturnType<typeof loadMyOverview>>;
