'use client';

import { RecordList } from '@/components/ui/record-window';
import { useState, type ReactNode } from 'react';
import type { DeskHistoryItem } from '@/modules/tasks/services/desk.service';
import { formatDeskDate } from './format-desk-date';
import { deskStyles, glassPanel } from './desk-styles';
import { DeskGlyph, type DeskGlyphName } from './desk-icons';

type Tab = 'today' | 'history' | 'team';

/** Team history shows only for people granted desk.read.all; the page passes it or nothing. */
export function MyDeskTabs({
  today,
  history,
  team,
  historyContent,
  heading,
  initialTab = 'today',
}: {
  today: ReactNode;
  history: DeskHistoryItem[];
  team?: ReactNode;
  initialTab?: Tab;
  historyContent?: ReactNode;
  heading?: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>(initialTab === 'team' && !team ? 'today' : initialTab);
  const tabs: { id: Tab; label: string; icon: DeskGlyphName }[] = [
    { id: 'today', label: 'Today', icon: 'plan' },
    { id: 'history', label: 'History', icon: 'history' },
    ...(team ? [{ id: 'team' as const, label: 'Team history', icon: 'team' as const }] : []),
  ];
  return (
    <>
      <div className={deskStyles.pageHeader}>
        {heading}
        <div className={deskStyles.segmented} role="tablist" aria-label="My Desk views">
          {tabs.map((item) => (
            <button
              key={item.id}
              id={`my-desk-tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              aria-controls="my-desk-panel"
              onClick={() => setTab(item.id)}
              className={`${deskStyles.segment} focus-visible:outline-2 focus-visible:outline-offset-2`}
            >
              <DeskGlyph name={item.icon} size={15} />
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div id="my-desk-panel" role="tabpanel" aria-labelledby={`my-desk-tab-${tab}`}>
        {tab === 'today' ? (
          today
        ) : tab === 'team' ? (
          team
        ) : (
          <>
            {historyContent}
            <DeskHistory history={history} />
          </>
        )}
      </div>
    </>
  );
}

export function DeskHistory({
  history,
  title = 'Work history',
  description = 'A record of the work you chose in My Desk when you finished the day. The score will return after its algorithm is approved.',
  emptyMessage,
}: {
  history: DeskHistoryItem[];
  title?: string;
  description?: string;
  emptyMessage?: string;
}) {
  return (
    <section className={glassPanel} aria-label={title}>
      <header className={deskStyles.panelHeader}>
        <span className={deskStyles.panelIcon} aria-hidden="true">
          <DeskGlyph name="history" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className={deskStyles.panelTitle}>{title}</h2>
          <p className={deskStyles.panelSubtitle}>{description}</p>
        </div>
        {history.length ? <span className={deskStyles.chip}>{history.length} days</span> : null}
      </header>
      <div className={deskStyles.panelBody}>
        {!history.length ? (
          <div className={deskStyles.empty}>
            <span>
              {emptyMessage ?? (
                <>
                  No daily snapshot yet. In My Desk, select your tasks and choose <b>I am done</b>{' '}
                  to save the first one.
                </>
              )}
            </span>
          </div>
        ) : (
          <RecordList className={deskStyles.list}>
            {history.map((item) => (
              <article key={item.id} className={`${deskStyles.row} ${deskStyles.rowWithTile}`}>
                <DateTile workDate={item.workDate} />
                <div className="min-w-0">
                  <time className={deskStyles.rowTitle} dateTime={item.workDate}>
                    {formatDeskDate(item.workDate)}
                  </time>
                  <div className={deskStyles.rowMeta}>
                    <Metric label="On time" value={item.completedOnTime} tone="ok" />
                    <Metric label="Overdue" value={item.overdue} tone="alert" />
                    <Metric label="Tomorrow" value={item.dueTomorrowNotStarted} />
                    <Metric label="Due soon" value={item.dueSoonInProgress} tone="warn" />
                  </div>
                </div>
                <span className={deskStyles.chip}>
                  {item.taskCount} task{item.taskCount === 1 ? '' : 's'}
                </span>
              </article>
            ))}
          </RecordList>
        )}
      </div>
    </section>
  );
}

/** A small calendar leaf. workDate is already an office date (YYYY-MM-DD), so reading it as a
 * UTC calendar date cannot shift the day. */
function DateTile({ workDate }: { workDate: string }) {
  const date = new Date(`${workDate}T12:00:00Z`);
  const month = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(date);
  const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(
    date,
  );
  return (
    <span className={deskStyles.dateTile} aria-hidden="true">
      <span className={deskStyles.dateMonth}>{month}</span>
      <span className={deskStyles.dateDay}>{workDate.slice(8, 10)}</span>
      <span className={deskStyles.dateWeekday}>{weekday}</span>
    </span>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: 'ok' | 'warn' | 'alert';
}) {
  const toneClass =
    value && tone === 'ok'
      ? deskStyles.chipOk
      : value && tone === 'warn'
        ? deskStyles.chipWarn
        : value && tone === 'alert'
          ? deskStyles.chipAlert
          : '';
  return (
    <span className={`${deskStyles.chip} ${toneClass}`}>
      {label} <b className="tabular-nums">{value}</b>
    </span>
  );
}
