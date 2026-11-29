export const RELEASE_JOURNEY_ID = '2026-11-29-team-work';
export const RELEASE_JOURNEY_EVENT = 'worktello:release-journey';
export type JourneyStep = { title: string; description: string; href: string; action: string };
/** Exactly five useful stops, using only destinations this staff member may open. */
export function releaseJourneySteps(
  permissions: readonly string[],
  leadership: boolean,
): JourneyStep[] {
  const has = (permission: string) => permissions.includes(permission);
  const tasks = has('task.read.own');
  const support = has('ticket.read.own');
  const approvals =
    tasks || has('contract.read') || has('payroll.read.own') || has('payroll.manage');
  return [
    {
      title: 'Your Overview',
      description:
        'Start with what needs your attention, your own work and the responsibilities relevant to you.',
      href: '/dashboard',
      action: 'Open Overview',
    },
    tasks
      ? {
          title: 'A focused My Desk',
          description:
            'Find your assigned tasks and keep selected tasks or projects in My Focus. Use “Add to my focus” wherever you see the bookmark.',
          href: '/my-desk',
          action: 'Open My Desk',
        }
      : support
        ? {
            title: 'Your support work',
            description:
              'Find the support requests available to you and open a request to follow its conversation and progress.',
            href: '/support/tickets',
            action: 'Open support',
          }
        : {
            title: 'Your profile',
            description: 'Keep your name and job title up to date so colleagues can recognise you.',
            href: '/profile',
            action: 'Open profile',
          },
    has('tenant.read')
      ? {
          title: 'Your teams',
          description:
            'See your teams and responsibilities. Select a team to open its details; editing follows your existing permissions.',
          href: '/teams',
          action: 'Open My Teams',
        }
      : {
          title: 'Make your workspace familiar',
          description:
            'Your account menu gives you your profile, appearance settings and release updates.',
          href: '/profile',
          action: 'Open profile',
        },
    approvals
      ? {
          title: 'Approvals in one place',
          description:
            'Expand the relevant card to review requests, respond to cover requests or follow Sent by me. Counts stay pending until the required action is taken.',
          href: '/approvals',
          action: 'Open Approvals',
        }
      : {
          title: 'Stay up to date',
          description:
            'Choose What’s new from your account menu to read the major-release summary and later updates.',
          href: '/dashboard',
          action: 'Open Overview',
        },
    tasks && (has('task.read.all') || leadership)
      ? {
          title: 'Projects and people',
          description:
            'Open a project to review its work. Team Overview gives you scoped workload and member progress without filling your personal desk.',
          href: '/spaces',
          action: 'Open projects',
        }
      : tasks
        ? {
            title: 'Your personal tasks',
            description:
              'Keep your private to-dos in Personal Tasks. They stay separate from your shared team work.',
            href: '/personal',
            action: 'Open Personal Tasks',
          }
        : {
            title: 'You’re ready',
            description:
              'Return to Overview whenever you need a starting point. Replay this five-step journey from your account menu.',
            href: '/dashboard',
            action: 'Open Overview',
          },
  ];
}
