import type { Permission } from '@coex/shared/core/permissions';

export const WALKTHROUGH_EVENT = 'worktello:guided-walkthrough';
export const AUDIENCES = ['hr', 'approver', 'accounts'] as const;
export type WalkthroughAudience = (typeof AUDIENCES)[number];
export type WalkthroughTarget = {
  selector: string;
  path: string;
  mode: 'click' | 'info';
  missing: string;
  permission?: Permission;
};
const nav = (section: string, label: string): WalkthroughTarget => ({
  selector: `[data-walkthrough="payroll-nav-${section}"]`,
  path: ['employees', 'structures', 'categories'].includes(section)
    ? '/payroll/salary-setup'
    : '/payroll',
  mode: 'click',
  missing: `Open Payroll to find ${label}. Payroll must be enabled and you need management access.`,
});
const content = (section: string): WalkthroughTarget => ({
  selector: `[data-walkthrough-page="${section}"] h1`,
  path: `/payroll/${section}`,
  mode: 'info',
  missing: 'This section is unavailable. Check your Payroll access and setup before continuing.',
});
export const WALKTHROUGH_TARGETS: Record<string, WalkthroughTarget> = {
  employeesNav: nav('employees', 'Team Members'),
  employees: content('employees'),
  structuresNav: nav('structures', 'Salary Structures'),
  structures: content('structures'),
  categoriesNav: nav('categories', 'Pay Items'),
  categories: content('categories'),
  runsNav: nav('runs', 'Payroll Runs'),
  runs: { ...content('runs'), selector: '[data-walkthrough="payroll-runs"]' },
  createRun: {
    selector: '[data-walkthrough="payroll-form-createRun"]',
    path: '/payroll/runs',
    mode: 'info',
    permission: 'payroll.manage',
    missing:
      'Run creation is available to HR after Payroll is enabled. No run is created by this tour.',
  },
  openCalculated: {
    selector: '[data-walkthrough-run-status="calculated"]',
    path: '/payroll/runs',
    mode: 'click',
    missing:
      'No calculated run is available for review. HR must prepare and calculate a run first. You can continue through the remaining guidance.',
  },
  openApproved: {
    selector:
      '[data-walkthrough-run-status="approved"], [data-walkthrough-run-status="paid"], [data-walkthrough-run-status="locked"]',
    path: '/payroll/runs',
    mode: 'click',
    missing:
      'No approved or paid run is available. Wait for an independent approval before recording payment.',
  },
  openEditable: {
    selector: '[data-walkthrough-run-status="draft"], [data-walkthrough-run-status="calculated"]',
    path: '/payroll/runs',
    mode: 'click',
    missing:
      'No draft or calculated run is available. Create a run when you are ready; this tour does not create one.',
  },
  breakdown: {
    selector: '[data-walkthrough="payroll-breakdown"] summary',
    path: '/payroll/runs',
    mode: 'info',
    missing: 'Open a permitted payroll run to inspect employee inputs and calculated payslips.',
  },
  calculate: {
    selector: '[data-walkthrough="payroll-form-calculate"]',
    path: '/payroll/runs',
    mode: 'info',
    permission: 'payroll.manage',
    missing:
      'Calculate is available on a draft or calculated run to HR. Open an editable run when one is available.',
  },
  approve: {
    selector: '[data-walkthrough="payroll-controls"]',
    path: '/payroll/runs',
    mode: 'info',
    permission: 'payroll.approve',
    missing: 'Open a calculated run. Approval is shown only to an eligible independent approver.',
  },
  payment: {
    selector: '[data-walkthrough="payroll-controls"]',
    path: '/payroll/runs',
    mode: 'info',
    permission: 'payroll.pay',
    missing: 'Open an approved run to inspect payment controls. Accounts access is required.',
  },
  payslip: {
    selector: '[data-walkthrough="payroll-payslip"]',
    path: '/payroll/runs',
    mode: 'info',
    missing:
      'A payslip appears after the run is calculated for an included employee. Open a calculated or approved run with employee snapshots.',
  },
};
export type WalkthroughContent = {
  title: string;
  enabled: boolean;
  audiences: WalkthroughAudience[];
  steps: { target: string; title: string; body: string }[];
};
const step = (target: string, title: string, body: string) => ({ target, title, body });
export const WALKTHROUGH_DEFAULTS: Record<string, WalkthroughContent> = {
  'payroll-hr': {
    title: 'Payroll · Prepare Payroll',
    enabled: true,
    audiences: ['hr'],
    steps: [
      step('employeesNav', 'Open Team Members', 'Click Team Members in the Payroll menu.'),
      step(
        'employees',
        'Check employee records',
        'Check the linked member, employment details and currency. Add or edit records only when you intend to make a real change.',
      ),
      step(
        'structuresNav',
        'Open Salary Structures',
        'Click Salary Structures in the Payroll menu.',
      ),
      step(
        'structures',
        'Check salary structures',
        'Review salary components. Salary History holds the effective assignment dates for each employee.',
      ),
      step('categoriesNav', 'Open Pay Items', 'Click Pay Items in the Payroll menu.'),
      step(
        'categories',
        'Check pay items',
        'Review earning and deduction categories before adding inputs to a payroll run.',
      ),
      step('runsNav', 'Open Payroll Runs', 'Click Payroll Runs in the Payroll menu.'),
      step(
        'createRun',
        'Prepare a monthly run',
        'Choose the pay month and currency when you are ready. Create run is a real action; use Next to continue this tour without submitting it.',
      ),
      step(
        'openEditable',
        'Open an editable run',
        'Click an existing draft or calculated payroll period to inspect its inputs.',
      ),
      step(
        'breakdown',
        'Review employee inputs',
        'Check overtime, leave, adjustments and holds. Editing an input can save real changes; this tour does not enter or save values.',
      ),
      step(
        'calculate',
        'Calculate and route for approval',
        'Calculate / recalculate creates the pay snapshot and determines the approval route. An independent eligible approver reviews it. The tour does not calculate or submit anything.',
      ),
    ],
  },
  'payroll-approver': {
    title: 'Payroll · Review Payroll',
    enabled: true,
    audiences: ['approver'],
    steps: [
      step('runsNav', 'Open Payroll Runs', 'Click Payroll Runs in the Payroll menu.'),
      step(
        'runs',
        'Find work awaiting review',
        'Look for calculated payroll runs. Your approval route and independence determine which runs you can approve.',
      ),
      step(
        'openCalculated',
        'Open a calculated run',
        'Click a calculated payroll period to inspect it.',
      ),
      step(
        'breakdown',
        'Review the pay breakdown',
        'Check employee inputs, additions, deductions, holds and calculated payslip snapshots before deciding.',
      ),
      step(
        'approve',
        'Make an independent decision',
        'Approve payroll appears only when you are an eligible independent approver. If changes are needed, ask HR to correct and recalculate before approval. An already approved run can be reopened with a reason where permitted. These are alternative decisions; this tour does not approve or reopen a run.',
      ),
    ],
  },
  'payroll-accounts': {
    title: 'Payroll · Record Payments',
    enabled: true,
    audiences: ['accounts'],
    steps: [
      step('runsNav', 'Open Payroll Runs', 'Click Payroll Runs in the Payroll menu.'),
      step(
        'runs',
        'Find an approved run',
        'Only independently approved payroll is ready for payment. Check the run status before proceeding.',
      ),
      step(
        'openApproved',
        'Open an approved or paid run',
        'Click an approved or paid payroll period.',
      ),
      step(
        'breakdown',
        'Check payment details',
        'Review employee amounts and holds. In Run controls, register and bank-transfer exports are available where permitted.',
      ),
      step(
        'payment',
        'Record payment, then lock',
        'Mark paid requires a payment reference after actual payment. Lock payroll is available after payment is recorded. Both are real business actions; the tour performs neither.',
      ),
      step(
        'payslip',
        'Find employee payslips',
        'Calculated snapshots provide a draft payslip PDF and bank copy. The current payslip design remains a draft. Finish the tour without downloading or sending anything automatically.',
      ),
    ],
  },
};
export function payrollAudiences(permissions: readonly string[]): WalkthroughAudience[] {
  if (!permissions.includes('payroll.read.all')) return [];
  return AUDIENCES.filter((role) =>
    permissions.includes(
      { hr: 'payroll.manage', approver: 'payroll.approve', accounts: 'payroll.pay' }[role],
    ),
  );
}
export function walkthroughSteps(content: WalkthroughContent, permissions: readonly string[]) {
  return content.steps.flatMap((item) => {
    const target = WALKTHROUGH_TARGETS[item.target];
    return target && (!target.permission || permissions.includes(target.permission))
      ? [{ ...item, ...target }]
      : [];
  });
}
/** Prefer the side with room, then clamp to the viewport without obscuring the target. */
export function walkthroughPosition(
  rect: { left: number; top: number; right: number; bottom: number },
  width: number,
  height: number,
  bubbleWidth: number,
  bubbleHeight: number,
) {
  const gap = 12,
    margin = 12;
  const w = Math.min(bubbleWidth, width - margin * 2),
    h = bubbleHeight;
  const choices = [
    { left: rect.right + gap, top: rect.top },
    { left: rect.left - w - gap, top: rect.top },
    { left: rect.left, top: rect.bottom + gap },
    { left: rect.left, top: rect.top - h - gap },
  ];
  const fit = choices.find(
    (p) =>
      p.left >= margin &&
      p.left + w <= width - margin &&
      p.top >= margin &&
      p.top + h <= height - margin,
  );
  const p = fit ?? choices[2];
  return {
    left: Math.max(margin, Math.min(p.left, width - w - margin)),
    top: Math.max(margin, Math.min(p.top, height - h - margin)),
    width: w,
  };
}

/** A module's first-visit prompt is acknowledged by any completed/skipped path. */
export function automaticWalkthroughs<T extends { progress: { status: string } | null }>(
  tours: T[],
): T[] {
  const active = tours.filter((tour) => tour.progress?.status === 'active');
  if (active.length) return active;
  return tours.some((tour) => tour.progress !== null) ? [] : tours;
}
