import { beforeEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const state = vi.hoisted(() => ({ permissions: [] as string[], leadership: false }));
vi.mock('@/modules/tasks/services/team-scope.service', () => ({
  hasTeamLeadership: async () => state.leadership,
}));
const loaders = vi.hoisted(() => ({ tasks: vi.fn(), support: vi.fn(), today: vi.fn() }));
vi.mock('@/modules/tasks/services/daily-commitment.service', () => ({
  loadDailyCommitments: loaders.today,
}));
vi.mock('@/lib/session', () => ({
  requireStaffUser: async () => ({ id: 'owner', role: 'agent', permissions: state.permissions }),
  asUser: async (_user: unknown, work: () => Promise<unknown>) => work(),
}));
vi.mock('@/modules/tasks/services/dashboard.service', () => ({ loadDashboard: loaders.tasks }));
vi.mock('@/modules/tickets/services/metrics.service', () => ({
  loadTeamDeskSnapshot: loaders.support,
}));
import DashboardPage from '@/app/(app)/team/overview/page';

beforeEach(() => {
  vi.clearAllMocks();
  state.leadership = false;
  loaders.tasks.mockResolvedValue({
    tiles: { open: 4, overdue: 1, dueToday: 0, unassigned: 1, blocked: 0 },
    bySpace: [{ id: '111111111111111111111111', label: 'Team Project', count: 4 }],
    byAssignee: [{ id: '222222222222222222222222', label: 'Colleague', count: 3 }],
    ageing: [],
  });
  loaders.support.mockResolvedValue({ open: 9, unassigned: 2, breached: 1, dueSoon: 0 });
});
it('renders team summaries without personal work, opportunities or timesheet widgets', async () => {
  state.permissions = ['task.read.all', 'ticket.read.all'];
  const html = renderToStaticMarkup(
    await DashboardPage({ searchParams: Promise.resolve({ view: 'overview' }) }),
  );
  expect(html).toContain('Team Overview');
  expect(html).toContain('Team Project');
  expect(html).toContain('Team Support');
  expect(html).toContain('Open Requests');
  for (const label of [
    'My Work',
    'My opportunities',
    'Logged this week',
    'scope=mine',
    'Open timesheet',
  ])
    expect(html).not.toContain(label);
  expect(loaders.tasks).toHaveBeenCalledWith({});
});
it('does not load team task or support data for own-work-only permission holders', async () => {
  state.permissions = ['task.read.own', 'ticket.read.own'];
  const html = renderToStaticMarkup(
    await DashboardPage({ searchParams: Promise.resolve({ view: 'overview' }) }),
  );
  expect(loaders.tasks).not.toHaveBeenCalled();
  expect(loaders.support).not.toHaveBeenCalled();
  expect(html).toContain('team reporting access');
});
it('keeps task and support reporting permissions independent', async () => {
  state.permissions = ['ticket.read.all'];
  const html = renderToStaticMarkup(
    await DashboardPage({ searchParams: Promise.resolve({ view: 'overview' }) }),
  );
  expect(loaders.tasks).not.toHaveBeenCalled();
  expect(loaders.support).toHaveBeenCalledOnce();
  expect(html).not.toContain('Team Project');
});

it('links project rows to filters and person rows to the shared workload drawer', async () => {
  state.permissions = ['task.read.all'];
  const html = renderToStaticMarkup(
    await DashboardPage({ searchParams: Promise.resolve({ view: 'overview' }) }),
  );
  expect(html).toContain('href="/tasks?space=111111111111111111111111"');
  expect(html).toContain('aria-haspopup="dialog"');
  expect(html).toContain('View 4 open tasks in Team Project');
  expect(html).toContain('View open tasks assigned to Colleague');
});

it('shows the scoped team dashboard to a captain without granting a global role', async () => {
  state.permissions = ['task.read.own'];
  state.leadership = true;
  const html = renderToStaticMarkup(
    await DashboardPage({ searchParams: Promise.resolve({ view: 'overview' }) }),
  );
  expect(loaders.tasks).toHaveBeenCalledWith({});
  expect(html).toContain('Team Project');
  expect(loaders.support).not.toHaveBeenCalled();
});

it('defaults to Today and includes members with no commitments', async () => {
  state.permissions = ['task.read.own'];
  state.leadership = true;
  loaders.today.mockResolvedValue({
    workDate: '2026-12-04',
    actorId: 'leader',
    viewPreference: 'cards',
    availableTasks: [],
    people: [
      {
        id: 'member',
        name: 'Member with no plan',
        commitments: [],
        total: 0,
        completed: 0,
        blocked: 0,
        requests: 0,
        dueUncommitted: [],
      },
    ],
  });
  const html = renderToStaticMarkup(await DashboardPage({ searchParams: Promise.resolve({}) }));
  expect(html).toContain('Member with no plan');
  expect(html).toContain('No commitments set');
  expect(html).toContain('aria-current="page"');
  expect(loaders.tasks).not.toHaveBeenCalled();
});

it('does not force a view before a user chooses one', async () => {
  state.permissions = ['task.read.own'];
  state.leadership = true;
  loaders.today.mockResolvedValue({
    workDate: '2026-12-04',
    actorId: 'leader',
    viewPreference: null,
    availableTasks: [],
    people: [],
    pendingEarlier: [],
  });
  const html = renderToStaticMarkup(await DashboardPage({ searchParams: Promise.resolve({}) }));
  expect(html).toContain('Your choice will be saved to your account.');
  expect(html).toContain('aria-pressed="false"');
  expect(html).not.toContain('<table');
});
