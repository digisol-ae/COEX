'use client';

import { useId, type ReactNode } from 'react';
import { deskStyles, glassPanel } from './desk-styles';
import { DeskGlyph, type DeskGlyphName } from './desk-icons';
import { useDeskFlag } from './desk-preference';

/** A My Desk glass panel whose body folds away; the browser remembers the choice per panel. */
export function CollapsiblePanel({
  storageKey,
  icon,
  title,
  subtitle,
  badge,
  className = '',
  children,
}: {
  storageKey: string;
  icon: DeskGlyphName;
  title: string;
  subtitle?: ReactNode;
  badge?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useDeskFlag(`worktello.myDesk.${storageKey}`);
  const bodyId = useId();
  const action = `${collapsed ? 'Expand' : 'Collapse'} ${title.toLowerCase()}`;
  return (
    <section className={`${glassPanel} ${className}`} aria-label={title}>
      <header className={deskStyles.panelHeader}>
        <span className={deskStyles.panelIcon} aria-hidden="true">
          <DeskGlyph name={icon} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className={deskStyles.panelTitle}>{title}</h2>
          {subtitle && !collapsed ? <p className={deskStyles.panelSubtitle}>{subtitle}</p> : null}
        </div>
        {badge}
        <button
          type="button"
          className={`has-tooltip ${deskStyles.iconAction}`}
          aria-expanded={!collapsed}
          aria-controls={bodyId}
          aria-label={action}
          data-tooltip={action}
          onClick={() => setCollapsed(!collapsed)}
        >
          <Chevron down={collapsed} />
        </button>
      </header>
      <div id={bodyId} className={deskStyles.panelBody} hidden={collapsed}>
        {children}
      </div>
    </section>
  );
}

export function Chevron({ down = false }: { down?: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={down ? 'm6 9 6 6 6-6' : 'm6 15 6-6 6 6'} />
    </svg>
  );
}
