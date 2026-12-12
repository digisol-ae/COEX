'use client';

import type { ReactNode } from 'react';
import { useDeskFlag } from './desk-preference';
import { deskStyles, glassPanel } from './desk-styles';
import { DeskGlyph } from './desk-icons';

/**
 * Today's two columns. The side panel (My tasks) can be collapsed to a slim strip so the main
 * panel (Today's commitments) takes the full width. The choice is kept per browser.
 */
export function TodayLayout({
  main,
  sideTitle,
  sideSubtitle,
  sideCount,
  children,
}: {
  main: ReactNode;
  sideTitle: string;
  sideSubtitle: string;
  sideCount: number;
  children: ReactNode;
}) {
  // Collapsed until opened, so today's commitments get the width first. A new key, so browsers
  // that saved the earlier open-by-default choice start collapsed too.
  const [collapsed, toggle] = useDeskFlag('worktello.myDesk.tasksPanelCollapsed', true);

  return (
    <div className={`${deskStyles.todayGrid} ${collapsed ? deskStyles.todayGridCollapsed : ''}`}>
      {main}
      {collapsed ? (
        <button
          type="button"
          className={`has-tooltip ${glassPanel} ${deskStyles.sideRail}`}
          aria-expanded={false}
          aria-label={`Show ${sideTitle}`}
          data-tooltip={`Show ${sideTitle}`}
          onClick={() => toggle(false)}
        >
          {/* One icon, the "open panel" arrow, with the count and then the panel's name below it. */}
          <span className={`${deskStyles.panelIcon} ${deskStyles.sideRailIcon}`} aria-hidden="true">
            <DeskGlyph name="expand" />
          </span>
          <span className={deskStyles.sideRailLabel}>
            {sideCount ? <span className={deskStyles.sideRailBadge}>{sideCount}</span> : null}
            {sideTitle}
          </span>
        </button>
      ) : (
        <section className={glassPanel} aria-labelledby="my-tasks-title">
          <header className={deskStyles.panelHeader}>
            <span className={deskStyles.panelIcon} aria-hidden="true">
              <DeskGlyph name="tasks" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 id="my-tasks-title" className={deskStyles.panelTitle}>
                {sideTitle}
              </h2>
              <p className={deskStyles.panelSubtitle}>{sideSubtitle}</p>
            </div>
            <button
              type="button"
              className={`has-tooltip ${deskStyles.iconAction}`}
              aria-expanded
              aria-label={`Collapse ${sideTitle}`}
              data-tooltip={`Collapse ${sideTitle}`}
              onClick={() => toggle(true)}
            >
              <DeskGlyph name="collapse" />
            </button>
          </header>
          <div className={deskStyles.panelBody}>{children}</div>
        </section>
      )}
    </div>
  );
}
