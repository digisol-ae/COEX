'use client';

import type { ReactNode } from 'react';
import { DeskGlyph, type DeskGlyphName } from './desk-icons';
import { useDeskFlag } from './desk-preference';
import { deskStyles, glassPanel } from './desk-styles';

export type HeroMetric = {
  icon: DeskGlyphName;
  label: string;
  value: string;
  tone?: 'alert';
};

/**
 * The day's greeting and metrics. It can be collapsed to one slim line that keeps the metrics as
 * small chips, so the commitments move up; the choice is kept per browser.
 */
export function HeroCard({
  eyebrow,
  greeting,
  name,
  summary,
  aside,
  metrics,
  progress,
}: {
  eyebrow: string;
  /** "Good afternoon"; the name follows it in colour. */
  greeting: string;
  name: string;
  summary: string;
  aside?: ReactNode;
  metrics: HeroMetric[];
  /** Today's commitments, shown as "done of total" when the hero is collapsed. */
  progress: { done: number; total: number };
}) {
  const [collapsed, setCollapsed] = useDeskFlag('worktello.myDesk.heroCollapsed');

  if (collapsed)
    return (
      <section className={`${glassPanel} ${deskStyles.heroCompact}`} aria-label="Today at a glance">
        <p className={deskStyles.heroCompactTitle}>
          {greeting}, <span className={deskStyles.greetingName}>{name}</span>
        </p>
        <ul className={deskStyles.heroCompactMetrics}>
          {progress.total ? (
            <li
              className={`${deskStyles.chip} ${progress.done === progress.total ? deskStyles.chipOk : ''}`}
              title="Today’s commitments done"
            >
              <DeskGlyph name="complete" size={13} />
              <b className="tabular-nums">
                {progress.done}/{progress.total}
              </b>
              done
            </li>
          ) : null}
          {metrics.map((metric) => (
            <li
              key={metric.label}
              className={`${deskStyles.chip} ${metric.tone === 'alert' ? deskStyles.chipAlert : ''}`}
              title={metric.label}
            >
              <DeskGlyph name={metric.icon} size={13} />
              <span className="sr-only">{metric.label}: </span>
              <b className="tabular-nums">{metric.value}</b>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className={`has-tooltip ${deskStyles.iconAction}`}
          aria-expanded={false}
          aria-label="Show today’s summary"
          data-tooltip="Show today’s summary"
          onClick={() => setCollapsed(false)}
        >
          <Chevron down />
        </button>
      </section>
    );

  return (
    <section className={`${glassPanel} ${deskStyles.hero}`} aria-label="Today at a glance">
      <div className={deskStyles.heroMain}>
        <div className="min-w-0 flex-1">
          <p className={deskStyles.eyebrow}>{eyebrow}</p>
          <h2 className={deskStyles.greeting}>
            {greeting}, <span className={deskStyles.greetingName}>{name}</span>
          </h2>
          <p className={deskStyles.summary}>{summary}</p>
        </div>
        {aside}
        <button
          type="button"
          className={`has-tooltip ${deskStyles.iconAction} ${deskStyles.heroToggle}`}
          aria-expanded
          aria-label="Collapse today’s summary"
          data-tooltip="Collapse today’s summary"
          onClick={() => setCollapsed(true)}
        >
          <Chevron />
        </button>
      </div>
      <dl className={deskStyles.metrics}>
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className={`${deskStyles.metric} ${metric.tone === 'alert' ? deskStyles.metricCardAlert : ''}`}
          >
            <span className={deskStyles.metricIcon} aria-hidden="true">
              <DeskGlyph name={metric.icon} size={17} />
            </span>
            <div className={deskStyles.metricText}>
              <dt className={deskStyles.metricLabel}>{metric.label}</dt>
              <dd className={deskStyles.metricValue}>{metric.value}</dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Chevron({ down = false }: { down?: boolean }) {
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
