vi.mock('@/components/ui/live-refresh', () => ({ LiveRefresh: () => null }));
vi.mock('@/modules/core/services/module-access.service', () => ({
  moduleAvailable: async () => true,
}));
vi.mock('@/modules/payroll/services/approval-policy.service', () => ({
  assignedPayrollRequests: async () => [],
}));
import { beforeEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { visibleGroups } from '@/components/navigation/navigation';
const state = vi.hoisted(() => ({ permissions: [] as string[] }));
const mocks = vi.hoisted(() => ({
  submittedTasks: vi.fn(),
  submittedContracts: vi.fn(),
  reviewTasks: vi.fn(),
  signContracts: vi.fn(),
  payroll: vi.fn(),
}));
vi.mock('@/lib/session', () => ({
  requireStaffUser: async () => ({ id: 'me', permissions: state.permissions }),
  asUser: async (_user: unknown, work: () => Promise<unknown>) => work(),
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));
vi.mock('@/modules/core/services/request-center.service', () => ({
  myTaskReviewRequests: mocks.submittedTasks,
  mySubmittedSigningRequests: mocks.submittedContracts,
  myTaskReviewApprovals: mocks.reviewTasks,
}));
vi.mock('@/modules/crm/services/agreement-signature.service', () => ({
  myContractSigningRequests: mocks.signContracts,
}));
vi.mock('@/modules/payroll/services/payroll.service', () => ({
  listPayroll: mocks.payroll,
  pendingLeaveApprovals: async () => [],
  pendingLegacyFinanceApprovals: async () => [],
  myLeaveCoverAssignments: async () => [],
}));
import RequestsPage from '@/app/(app)/requests/submitted-requests';
import ApprovalsPage from '@/app/(app)/approvals/page';
beforeEach(() => {
  vi.clearAllMocks();
  mocks.submittedTasks.mockResolvedValue([
    { _id: 'sent', number: 'T-1', title: 'Sent task', review: { reviewedAt: null } },
  ]);
  mocks.reviewTasks.mockResolvedValue([{ _id: 'incoming', number: 'T-2', title: 'Incoming task' }]);
  mocks.submittedContracts.mockResolvedValue([
    {
      _id: 'sent-contract',
      contractId: 'contract',
      contractNumber: 'C-1',
      customerName: 'Sent client',
      status: 'pending',
      expiresAt: new Date('2099-01-01'),
    },
  ]);
  mocks.signContracts.mockResolvedValue([
    { _id: 'incoming-contract', contractNumber: 'C-2', customerName: 'Incoming client' },
  ]);
  mocks.payroll.mockResolvedValue([]);
});
it('separates submitted requests from assigned decisions even when one user has both roles', async () => {
  state.permissions = ['task.read.own', 'task.read.all', 'contract.read'];
  const submitted = renderToStaticMarkup(await RequestsPage());
  const incoming = renderToStaticMarkup(await ApprovalsPage());
  expect(submitted).toContain('Sent task');
  expect(submitted).toContain('Sent client');
  expect(submitted).not.toContain('Incoming task');
  expect(submitted).not.toContain('Incoming client');
  expect(incoming).toContain('Incoming task');
  expect(incoming).toContain('/approvals/incoming-contract');
  expect(incoming).toContain('Sent by me');
  expect(incoming).toContain('Sent task');
  expect(incoming).not.toContain('<details open');
});
it('makes assigned task reviews available without a global task-read permission', async () => {
  state.permissions = ['task.read.own'];
  const groups = visibleGroups(['task.read.own']);
  expect(
    groups.find((group) => group.id === 'my-work')?.items.some((item) => item.href === '/requests'),
  ).toBe(false);
  expect(groups.flatMap((group) => group.items).some((item) => item.href === '/approvals')).toBe(
    true,
  );
  await ApprovalsPage();
  expect(mocks.reviewTasks).toHaveBeenCalled();
  expect(mocks.signContracts).not.toHaveBeenCalled();
});
it('uses only self-service payroll reads for personal requests', async () => {
  state.permissions = ['payroll.read.own'];
  await RequestsPage();
  for (const kind of ['leave', 'loan', 'reimbursement'])
    expect(mocks.payroll).toHaveBeenCalledWith(kind, true);
  expect(mocks.submittedTasks).not.toHaveBeenCalled();
  expect(mocks.submittedContracts).not.toHaveBeenCalled();
});

it('renders collapsed request cards with pending-action counts', async () => {
  state.permissions = ['task.read.own', 'contract.read'];
  const html = renderToStaticMarkup(await ApprovalsPage());
  expect(html).toContain('1 pending tasks for review');
  expect(html).toContain('1 pending contracts for signature');
  expect(html).toContain('2 pending sent by me');
  expect(html).not.toContain('<details open');
  mocks.reviewTasks.mockResolvedValue([]);
  const after = renderToStaticMarkup(await ApprovalsPage());
  expect(after).toContain('0 pending tasks for review');
});
