import { GuidedWalkthroughProvider } from '@/modules/tutorials/guided-walkthrough';
import { listMyWalkthroughs } from '@/modules/tutorials/walkthrough.service';
import { ReleaseJourney } from '@/components/navigation/release-journey';
import { releaseJourneySteps } from '@/modules/core/release-journey';
import { hasSeenReleaseJourney } from '@/modules/core/services/release-journey.service';
import { FocusProvider } from '@/components/tasks/desk-focus-button';
import { listMyFocusKeys } from '@/modules/tasks/services/desk-focus.service';
import { hasTeamLeadership } from '@/modules/tasks/services/team-scope.service';
import { QuickCreate } from '@/components/navigation/quick-create';
import { SidebarToggle } from '@/components/navigation/sidebar-controls';
import { redirect } from 'next/navigation';
import { FloatingTutorial } from '@/modules/tutorials/floating-tutorial';
import { ModuleContext } from '@/components/navigation/module-context';
import { DeskProvider } from '@/components/tasks/desk-task-button';
import { listDailyTaskIds } from '@/modules/tasks/services/daily-commitment.service';
import { asUser, requireStaffUser as requireUser } from '@/lib/session';
import { getRunningTimer } from '@/modules/time/services/time.service';
import { countMyOpenTasks, listTasks } from '@/modules/tasks/services/task.service';
import { countContractsNeedingRenewal } from '@/modules/crm/services/contract.service';
import { countUnreadTickets } from '@/modules/tickets/services/unread.service';
import { FloatingTimer } from '@/modules/time/components/floating-timer';
import { TimerTray } from '@/modules/time/components/timer-tray';
import { IconRail } from '@/components/navigation/icon-rail';
import { Sidebar } from '@/components/navigation/sidebar';
import { MobileNavigation } from '@/components/navigation/mobile-navigation';
import { QuickSearch } from '@/components/navigation/quick-search';
import { BackButton } from '@/components/navigation/back-button';
import { UserMenu } from '@/components/navigation/user-menu';
import { ThemeMenu } from '@/components/navigation/theme-menu';
import { WhatsNew } from '@/components/navigation/whats-new';
import { getPublishedReleases } from '@/modules/core/services/release-content.service';
import { orderGroups, visibleGroups } from '@/components/navigation/navigation';
import { getNavigationOrder } from '@/modules/core/services/user.service';
import { ToastProvider } from '@/components/ui/toast';
import { GlobalTooltip } from '@/components/ui/global-tooltip';
import { StaffNotifications } from '@/components/navigation/staff-notifications';
import { BrowserNotifications } from '@/components/navigation/browser-notifications';

/**
 * Shell for every signed in screen.
 *
 * Three parts: a rail of destinations that never moves, a panel that lists what is inside the
 * current area, and a bar carrying search, the running timer and identity. Permissions are applied
 * on the server, so a link the person may not open is never sent to the browser at all.
 */
export default async function AppLayout({
  children,
  setupModal,
}: {
  children: React.ReactNode;
  setupModal: React.ReactNode;
}) {
  const user = await requireUser();
  if (user.role === 'client_contact') redirect('/portal');
  /**
   * The badges on the rail: a prompt to act, never a total.
   *
   * Tasks counts my open tasks. Support counts tickets where the customer has written since I last
   * looked, because an open ticket I have already read is not news, and a badge that is always
   * lit teaches people to ignore the rail. Unassigned tickets count for whoever sees the whole desk.
   */
  const { timer, counts, order, deskIds, assignedIds, focusKeys } = await asUser(
    user,
    async () => ({
      focusKeys: user.permissions.includes('task.read.own') ? await listMyFocusKeys() : [],
      assignedIds: user.permissions.includes('task.read.own')
        ? (await listTasks({ assigneeId: user.id, includeClosed: true })).map((task) => task.id)
        : [],
      deskIds: user.permissions.includes('task.read.own') ? await listDailyTaskIds() : [],
      timer: user.permissions.includes('task.read.own') ? await getRunningTimer() : null,
      order: await getNavigationOrder(),
      counts: {
        '/tasks': user.permissions.includes('task.read.own')
          ? await countMyOpenTasks(user.id)
          : undefined,
        // Contracts that are expiring or have ended, so renewals are noticed before the customer is.
        '/contracts': user.permissions.includes('contract.read')
          ? await countContractsNeedingRenewal()
          : undefined,
        '/support/tickets': user.permissions.includes('ticket.read.own')
          ? await countUnreadTickets({
              includeUnassigned: user.permissions.includes('ticket.read.all'),
            })
          : undefined,
      },
    }),
  );

  const walkthroughs = await asUser(user, listMyWalkthroughs);
  const news = await asUser(user, getPublishedReleases);
  const journeySeen = await asUser(user, hasSeenReleaseJourney);
  const leadership = await asUser(user, hasTeamLeadership);

  const groups = orderGroups(visibleGroups(user.permissions, user.role, leadership), order);

  return (
    <GuidedWalkthroughProvider tours={walkthroughs}>
      <ToastProvider>
        <FocusProvider initialKeys={focusKeys}>
          <DeskProvider
            userId={user.permissions.includes('task.read.own') ? user.id : ''}
            initialIds={deskIds}
            assignedIds={assignedIds}
          >
            <div className="flex min-h-screen">
              <IconRail permissions={user.permissions} counts={counts} groups={groups} />
              <Sidebar
                groups={groups}
                counts={counts}
                tenantName={user.tenantName}
                canManageTasks={user.permissions.includes('task.manage')}
              />

              <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 z-40 flex touch-manipulation items-center gap-1 sm:gap-1.5 border-b border-[var(--color-line)] bg-[var(--color-surface)]/95 px-4 py-2 pointer-events-auto backdrop-blur sm:px-6">
                  <MobileNavigation
                    groups={groups}
                    canManageTasks={user.permissions.includes('task.manage')}
                    permissions={user.permissions}
                    tenantName={user.tenantName}
                    counts={counts}
                    unreadTickets={counts['/support/tickets']}
                    renewalsDue={counts['/contracts']}
                  />

                  <SidebarToggle />
                  <BackButton />

                  <p className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--color-ink)] sm:hidden">
                    {user.tenantName}
                  </p>

                  <div className="hidden min-w-8 flex-1 justify-center sm:flex">
                    <QuickSearch />
                  </div>

                  {user.permissions.includes('task.read.own') ? (
                    <TimerTray running={Boolean(timer)} />
                  ) : null}

                  <QuickCreate
                    task={user.permissions.includes('task.manage')}
                    ticket={user.permissions.includes('ticket.manage')}
                    lead={user.permissions.includes('lead.manage')}
                  />
                  <StaffNotifications />
                  <ThemeMenu current={user.theme} />

                  <UserMenu
                    name={user.name}
                    email={user.email}
                    tenantName={user.tenantName}
                    newsUnseen={Boolean(news.latestId && user.releaseNotesSeen !== news.latestId)}
                  />
                </header>

                <main className="flex-1 px-3 py-3 sm:px-5 sm:py-4">
                  <ModuleContext />
                  {children}
                </main>

                {setupModal}
                <ReleaseJourney
                  seen={journeySeen}
                  steps={releaseJourneySteps(user.permissions, leadership)}
                />
                <WhatsNew
                  key={news.latestId}
                  seen={user.releaseNotesSeen}
                  releases={news.releases}
                  latestId={news.latestId}
                />

                <FloatingTutorial />
                <GlobalTooltip />
                <BrowserNotifications />

                {user.permissions.includes('task.read.own') ? (
                  <FloatingTimer
                    running={
                      timer
                        ? {
                            kind: timer.kind,
                            itemId: timer.itemId,
                            itemNumber: timer.itemNumber,
                            itemTitle: timer.itemTitle,
                            startedAt: timer.startedAt.toISOString(),
                          }
                        : null
                    }
                  />
                ) : null}
              </div>
            </div>
          </DeskProvider>
        </FocusProvider>
      </ToastProvider>
    </GuidedWalkthroughProvider>
  );
}
