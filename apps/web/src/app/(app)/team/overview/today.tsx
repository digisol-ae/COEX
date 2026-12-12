'use client';
import { SearchSelect } from '@/components/ui/search-select';

import { deskStyles, glassPanel } from '../../my-desk/desk-styles';
import { TaskPicker } from '@/components/tasks/task-picker';
import { CalendarInput } from '@/components/ui/calendar-input';
import Link from 'next/link';
import { Icon, IconButton } from '@/components/ui/icon-button';
import { SettingsDrawer } from '@/components/ui/settings-drawer';
import { formatMinutes } from '@coex/shared/time/week';
import { STATUS_LABELS } from '@/modules/tickets/labels';
import { Card, Button } from '@/components/ui';
import { Avatar } from '@/components/ui/avatar';
import { formatDate, formatTimestamp } from '@coex/shared/core/date-format';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import type { loadDailyCommitments } from '@/modules/tasks/services/daily-commitment.service';
import { commitmentAction, commitTodayAction, saveTodayViewAction } from './today-actions';

type Data = Awaited<ReturnType<typeof loadDailyCommitments>>;
const control = 'rounded border border-[var(--color-line)] px-2 py-1 text-sm disabled:opacity-50';

function CommitmentRow({
  row,
  own,
  run,
  pending,
  activity,
}: {
  row: Data['people'][number]['commitments'][number];
  own: boolean;
  activity?: NonNullable<Data['people'][number]['recordedWork']>[number];
  pending: boolean;
  run: (work: () => Promise<{ error?: string }>) => void;
}) {
  const [mode, setMode] = useState<'block' | 'request' | null>(null);
  const [reason, setReason] = useState('');
  const [date, setDate] = useState('');
  const change = (action: Parameters<typeof commitmentAction>[0]['action']) =>
    run(() => commitmentAction({ id: row.id, revision: row.revision, action, reason, date }));
  const iconAction = `has-tooltip ${deskStyles.iconAction}`;
  const stateLabel = row.done
    ? 'Completed'
    : row.movedTo
      ? `Moved to ${formatDate(row.movedTo)}`
      : row.removed
        ? 'Removed — retained in daily total'
        : row.status;
  return (
    <li className={`${deskStyles.row} ${row.done ? deskStyles.done : ''}`}>
      <div className="min-w-0">
        <Link className={deskStyles.rowTitle} href={`/tasks/${row.taskId}`}>
          <span className={deskStyles.rowNumber}>{row.number} · </span>
          {row.title}
        </Link>
        <div className={deskStyles.rowMeta}>
          <span className="min-w-0 truncate">{row.project}</span>
          <span className={`${deskStyles.chip} ${row.done ? deskStyles.chipOk : ''}`}>
            {stateLabel}
          </span>
          {row.dueDate ? <span>Due {formatDate(row.dueDate)}</span> : null}
          {activity ? (
            <span>
              {formatMinutes(activity.minutes)} recorded
              {activity.running ? ' · Timer running' : ''} · Updated{' '}
              {formatTimestamp(activity.lastRecordedAt)}
            </span>
          ) : null}
        </div>
      </div>
      <div className={deskStyles.rowActions}>
        {own && !row.movedTo ? (
          <>
            <button
              type="button"
              className={`${iconAction} ${row.done ? '' : deskStyles.iconActionOk}`}
              aria-label={row.done ? 'Reopen my commitment' : 'Complete my commitment'}
              data-tooltip={row.done ? 'Reopen my commitment' : 'Complete my commitment'}
              disabled={pending}
              onClick={() => change(row.done ? 'reopen' : 'complete')}
            >
              <Icon name={row.done ? 'restore' : 'status'} size={17} />
            </button>
            <button
              type="button"
              className={`${iconAction} ${row.blocker ? deskStyles.iconActionWarn : ''}`}
              aria-label={row.blocker ? 'Edit or clear blocker' : 'Flag a blocker'}
              data-tooltip={row.blocker ? 'Edit or clear blocker' : 'Flag a blocker'}
              aria-expanded={mode === 'block'}
              disabled={pending}
              onClick={() => {
                setMode(mode === 'block' ? null : 'block');
                setReason(row.blocker);
              }}
            >
              <Icon name="alert" />
            </button>
            {!row.done && !row.removed && row.requestStatus !== 'pending' ? (
              <button
                type="button"
                className={iconAction}
                aria-label="Request another day"
                data-tooltip="Request another day"
                aria-expanded={mode === 'request'}
                disabled={pending}
                onClick={() => {
                  setMode(mode === 'request' ? null : 'request');
                  setReason('');
                }}
              >
                <Icon name="calendar" />
              </button>
            ) : null}
            <button
              type="button"
              className={iconAction}
              aria-label={row.removed ? 'Restore commitment' : 'Remove commitment from today'}
              data-tooltip={row.removed ? 'Restore commitment' : 'Remove commitment from today'}
              disabled={pending}
              onClick={() => change(row.removed ? 'restore' : 'remove')}
            >
              <Icon name={row.removed ? 'restore' : 'close'} />
            </button>
          </>
        ) : null}
        {!own && row.requestStatus === 'pending' ? (
          <span className="flex flex-wrap gap-1">
            <button
              type="button"
              className={`${deskStyles.button} ${deskStyles.buttonPrimary}`}
              disabled={pending}
              onClick={() => change('accept')}
            >
              Accept new day
            </button>
            <button
              type="button"
              className={`${deskStyles.button} ${deskStyles.buttonQuiet}`}
              disabled={pending}
              onClick={() => change('decline')}
            >
              Keep current day
            </button>
          </span>
        ) : null}
      </div>
      {row.blocker ? (
        <p className={`${deskStyles.rowNote} ${deskStyles.rowNoteWarn}`}>Blocked: {row.blocker}</p>
      ) : null}
      {row.requestStatus !== 'none' ? (
        <p className={deskStyles.rowNote}>
          Day change {row.requestStatus}: {formatDate(row.requestedDate)} · {row.requestReason}
        </p>
      ) : null}
      {mode ? (
        <form
          className={deskStyles.inlineForm}
          onSubmit={(e) => {
            e.preventDefault();
            change(mode);
          }}
        >
          {mode === 'request' ? (
            <label className="min-w-36">
              <span className={deskStyles.fieldLabel}>New day</span>
              <CalendarInput
                aria-label="Requested day"
                className={`${deskStyles.field} w-full`}
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          ) : null}
          <label className="min-w-48 flex-1">
            <span className={deskStyles.fieldLabel}>{mode === 'block' ? 'Blocker' : 'Reason'}</span>
            <input
              className={`${deskStyles.field} w-full`}
              required={mode === 'request'}
              maxLength={1000}
              value={reason}
              autoFocus
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <div className="flex gap-1.5">
            <button
              type="submit"
              className={`${deskStyles.button} ${deskStyles.buttonPrimary}`}
              disabled={pending}
            >
              {mode === 'request'
                ? 'Request'
                : row.blocker && !reason.trim()
                  ? 'Clear blocker'
                  : 'Save'}
            </button>
            <button
              type="button"
              className={`${deskStyles.button} ${deskStyles.buttonQuiet}`}
              onClick={() => setMode(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}
      {row.history.length > 1 ? (
        <details className={`${deskStyles.disclosure} col-span-full`}>
          <summary>History</summary>
          <ul className={deskStyles.timeline}>
            {row.history.map((h, i) => (
              <li key={i}>
                {formatTimestamp(h.at)} · {h.action} {h.detail}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </li>
  );
}

export function TodayCommitments({ data, personal = false }: { data: Data; personal?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, 30_000);
    return () => clearInterval(timer);
  }, [router]);
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [memberId, setMemberId] = useState('');
  const [viewAll, setViewAll] = useState(false);
  const [attention, setAttention] = useState<'all' | 'blocked' | 'no-plan' | 'requests'>('all');
  const [layout, setLayout] = useState<'cards' | 'list' | null>(data.viewPreference ?? null);
  const [openedMember, setOpenedMember] = useState<string | null>(null);
  const rankedAll = [...data.people].sort((a, b) => {
    if (!a.total || !b.total)
      return Number(Boolean(b.total)) - Number(Boolean(a.total)) || a.name.localeCompare(b.name);
    return (
      b.completed / b.total - a.completed / a.total ||
      b.completed - a.completed ||
      a.name.localeCompare(b.name)
    );
  });
  const ranked = rankedAll.filter(
    (person) =>
      attention === 'all' ||
      (attention === 'blocked'
        ? person.blocked > 0
        : attention === 'no-plan'
          ? !person.total
          : person.requests > 0),
  );
  const visibleMembers = viewAll ? ranked : ranked.slice(0, 10);
  const selectedMember = data.people.find((person) => person.id === openedMember);
  const total = data.people.reduce((n, p) => n + p.total, 0);
  const completed = data.people.reduce((n, p) => n + p.completed, 0);
  const blocked = data.people.reduce((n, p) => n + p.blocked, 0);
  const requests = data.people.reduce((n, p) => n + p.requests, 0);
  const noPlan = data.people.filter((p) => !p.total).length;
  const recordedMinutes = data.people.reduce(
    (sum, p) => sum + (p.recordedWork ?? []).reduce((n, item) => n + item.minutes, 0),
    0,
  );
  const running = data.people.reduce(
    (sum, p) => sum + (p.recordedWork ?? []).filter((item) => item.running).length,
    0,
  );
  function chooseView(view: 'cards' | 'list') {
    const previous = layout;
    setLayout(view);
    setError('');
    start(async () => {
      const result = await saveTodayViewAction(view);
      if (result.error) {
        setLayout(previous);
        setError(result.error);
      }
    });
  }
  function run(work: () => Promise<{ error?: string }>) {
    setError('');
    start(async () => {
      const result = await work();
      setError(result.error ?? '');
    });
  }
  return (
    <section
      aria-label={personal ? "Today's commitments" : 'Team Today'}
      className={
        personal
          ? `${glassPanel} ${deskStyles.overflowVisible} space-y-3 px-4 pt-3.5 pb-3`
          : 'space-y-4'
      }
    >
      {personal ? (
        <header className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <span className={deskStyles.panelIcon} aria-hidden="true">
            <Icon name="status" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className={deskStyles.panelTitle}>Today’s commitments</h2>
            <p className={deskStyles.panelSubtitle}>
              {recordedMinutes || running
                ? `${formatMinutes(recordedMinutes)} recorded${running ? ` · ${running} running` : ''}`
                : 'What you plan to finish today'}
            </p>
          </div>
          {total ? (
            <span className={`${deskStyles.chip} ${completed === total ? deskStyles.chipOk : ''}`}>
              {completed}/{total} done · {Math.round((completed / total) * 100)}%
            </span>
          ) : null}
        </header>
      ) : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <h2 className="text-lg font-semibold">Today</h2>
          <span className="text-sm text-[var(--color-ink-muted)]">{formatDate(data.workDate)}</span>
          <span className="text-sm">
            {total
              ? `${completed} of ${total} completed · ${Math.round((completed / total) * 100)}%`
              : 'No commitments set'}
          </span>
          {data.activityAvailable ? (
            <span className="text-sm">
              Recorded time {formatMinutes(recordedMinutes)} · {running} timers running
            </span>
          ) : null}
        </div>
      )}
      {!personal ? (
        <div
          className="flex flex-wrap gap-x-4 gap-y-2 text-sm"
          role="group"
          aria-label="Today attention filters"
        >
          {(
            [
              ['all', `All members (${data.people.length})`],
              ['blocked', `Blocked (${blocked})`],
              ['no-plan', `No commitments (${noPlan})`],
              ['requests', `Pending requests (${requests})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={attention === key}
              className={
                attention === key
                  ? 'font-semibold underline underline-offset-4'
                  : 'text-[var(--color-ink-muted)] hover:underline'
              }
              onClick={() => {
                setAttention(key);
                setViewAll(false);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
      {total && !personal ? (
        <progress
          aria-label="Commitment completion"
          value={completed}
          max={total}
          className="block h-1 w-full accent-[var(--color-status-ok)]"
        />
      ) : null}
      {personal ? (
        <form
          className="flex w-full items-center gap-1.5"
          aria-label="Add a task to today's commitments"
          onSubmit={(e) => {
            e.preventDefault();
            if (selected && (personal || memberId))
              run(() => commitTodayAction(selected, personal ? undefined : memberId));
          }}
        >
          <TaskPicker
            tasks={data.availableTasks}
            value={selected}
            onChange={setSelected}
            showAssignment={personal}
            disabled={pending}
            className={`${deskStyles.field} w-full`}
          />
          <button
            type="submit"
            className={`has-tooltip ${deskStyles.iconAction} ${deskStyles.iconActionAccent}`}
            aria-label="Add selected task to today's commitments"
            data-tooltip="Add selected task to today's commitments"
            disabled={pending || !selected}
          >
            <Icon name="add" />
          </button>
        </form>
      ) : (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">Assign for today</summary>
          <div className="mt-3">
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (selected && (personal || memberId))
                  run(() => commitTodayAction(selected, personal ? undefined : memberId));
              }}
            >
              {!personal ? (
                <SearchSelect
                  searchable
                  className={control}
                  aria-label="Member to assign for today"
                  required
                  value={memberId}
                  onChange={(e) => setMemberId(e.target.value)}
                >
                  <option value="">Choose a member</option>
                  {data.people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </SearchSelect>
              ) : null}
              <TaskPicker
                tasks={data.availableTasks}
                value={selected}
                onChange={setSelected}
                showAssignment={personal}
                disabled={pending}
              />
              <button
                className={control}
                disabled={pending || !selected || (!personal && !memberId)}
              >
                {personal ? 'Add to today' : 'Assign for today'}
              </button>
            </form>
          </div>
        </details>
      )}
      {error && !selectedMember ? (
        <p
          role="alert"
          className={
            personal
              ? `${deskStyles.rowNote} ${deskStyles.rowNoteAlert}`
              : 'text-sm text-[var(--color-status-alert)]'
          }
        >
          {error}
        </p>
      ) : null}
      {!personal ? (
        <p className="text-xs text-[var(--color-ink-muted)]">
          All active staff in your reporting scope. Task details follow your project and
          private-folder access.
        </p>
      ) : null}
      {data.pendingEarlier?.length ? (
        <section aria-label="Pending requests from earlier days" className="space-y-2">
          <h3 className="text-sm font-semibold">Pending requests from earlier days</h3>
          {data.pendingEarlier.map((request) => (
            <div key={request.id} className="border-b border-[var(--color-line)] py-2 text-sm">
              <p>
                <b>{request.memberName}</b> ·{' '}
                <Link className="hover:underline" href={`/tasks/${request.taskId}`}>
                  {request.title}
                </Link>
              </p>
              <p>
                {formatDate(request.workDate)} → {formatDate(request.requestedDate)} ·{' '}
                {request.reason}
              </p>
              {request.memberId !== data.actorId ? (
                <div className="mt-2 flex gap-2">
                  <button
                    className={control}
                    disabled={
                      pending || !request.requestedDate || request.requestedDate <= data.workDate
                    }
                    onClick={() =>
                      run(() =>
                        commitmentAction({
                          id: request.id,
                          revision: request.revision,
                          action: 'accept',
                        }),
                      )
                    }
                  >
                    Accept new day
                  </button>
                  <button
                    className={control}
                    disabled={pending}
                    onClick={() =>
                      run(() =>
                        commitmentAction({
                          id: request.id,
                          revision: request.revision,
                          action: 'decline',
                        }),
                      )
                    }
                  >
                    Decline request
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </section>
      ) : null}
      {!data.people.length ? (
        <p className="text-sm text-[var(--color-ink-muted)]">No members in your reporting scope.</p>
      ) : null}
      {personal ? (
        data.people.map((person) => (
          <MemberWork
            key={person.id}
            person={person}
            showHeading={false}
            actorId={data.actorId}
            run={run}
            pending={pending}
          />
        ))
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">
              {viewAll ? 'All team members' : 'Top 10 by commitment completion'}
            </h3>
            <button
              className="has-tooltip text-sm text-[var(--color-ink-muted)]"
              type="button"
              aria-label="About completion ranking"
              data-tooltip="Ranked by completed commitments divided by total commitments. Counts show the size of each plan. This is not an employee performance score."
            >
              ⓘ
            </button>
            {ranked.length > 10 ? (
              <Button
                variant="secondary"
                type="button"
                onClick={() => setViewAll((value) => !value)}
              >
                {viewAll ? 'Show top 10' : `View all (${ranked.length})`}
              </Button>
            ) : (
              <span className="ml-auto text-xs text-[var(--color-ink-muted)]">
                All {ranked.length} members
              </span>
            )}
          </div>
          <div role="group" aria-label="Member view" className="flex gap-1">
            <IconButton
              icon="grid"
              label="Card view (Board)"
              aria-pressed={layout === 'cards'}
              className={
                layout === 'cards'
                  ? 'bg-[var(--color-surface-muted)] ring-1 ring-[var(--color-line-strong)]'
                  : ''
              }
              disabled={pending}
              onClick={() => chooseView('cards')}
            />
            <IconButton
              icon="queue"
              label="List view"
              aria-pressed={layout === 'list'}
              className={
                layout === 'list'
                  ? 'bg-[var(--color-surface-muted)] ring-1 ring-[var(--color-line-strong)]'
                  : ''
              }
              disabled={pending}
              onClick={() => chooseView('list')}
            />
          </div>
          {layout !== null && !ranked.length ? (
            <p className="text-sm text-[var(--color-ink-muted)]">No members match this filter.</p>
          ) : null}
          {layout === null ? (
            <p className="text-sm text-[var(--color-ink-muted)]">
              Choose Card view or List view. Your choice will be saved to your account.
            </p>
          ) : layout === 'cards' ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visibleMembers.map((person, index) => (
                <Card
                  key={person.id}
                  className={openedMember === person.id ? 'ring-2 ring-[var(--color-action)]' : ''}
                >
                  <button
                    type="button"
                    aria-expanded={openedMember === person.id}
                    aria-haspopup="dialog"
                    onClick={() =>
                      setOpenedMember((current) => (current === person.id ? null : person.id))
                    }
                    className="w-full rounded-[var(--radius-card)] p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar name={person.name} size="small" />
                      <span className="min-w-0 flex-1 font-semibold">{person.name}</span>
                      <span className="text-xs text-[var(--color-ink-muted)]">
                        {person.total ? `#${index + 1}` : '—'}
                      </span>
                    </div>
                    <p className="mt-4 text-sm">
                      {person.total ? (
                        <>
                          <b className="text-lg tabular-nums">
                            {Math.round((person.completed / person.total) * 100)}%
                          </b>
                          <span className="ml-2 text-[var(--color-ink-muted)]">
                            {person.completed} of {person.total} completed
                          </span>
                        </>
                      ) : (
                        'No commitments set'
                      )}
                    </p>
                    {person.total ? (
                      <progress
                        aria-label={`${person.name} completion`}
                        value={person.completed}
                        max={person.total}
                        className="mt-2 block h-1 w-full accent-[var(--color-status-ok)]"
                      />
                    ) : null}
                    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--color-ink-muted)]">
                      <span>{person.blocked} blocked</span>
                      <span>{person.requests} requests</span>
                      {person.recordedWork !== null && person.recordedWork !== undefined ? (
                        <span>
                          {person.recordedWork.length
                            ? `${formatMinutes(person.recordedWork.reduce((sum, item) => sum + item.minutes, 0))} recorded${person.recordedWork.some((item) => item.running) ? ' · Timer running' : ''}`
                            : 'No time recorded'}
                        </span>
                      ) : null}
                      {person.dueUncommitted.length ? (
                        <span className="text-[var(--color-status-warn)]">
                          {person.dueUncommitted.length} due today, uncommitted
                        </span>
                      ) : null}
                    </div>
                    <span className="mt-3 block text-xs font-medium">View day details →</span>
                  </button>
                </Card>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-line)] text-xs text-[var(--color-ink-muted)]">
                    <th className="py-3 pr-3">Member</th>
                    <th className="px-3 py-3">Completed</th>
                    <th className="px-3 py-3">Completion</th>
                    {data.activityAvailable ? <th className="px-3 py-3">Recorded work</th> : null}
                    <th className="px-3 py-3">Blocked</th>
                    <th className="px-3 py-3">Requests</th>
                    <th className="px-3 py-3">Due today, uncommitted</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleMembers.map((person, index) => (
                    <tr key={person.id} className="border-b border-[var(--color-line)]">
                      <td className="py-3 pr-3">
                        <button
                          className="flex items-center gap-2 text-left font-semibold hover:underline"
                          aria-expanded={openedMember === person.id}
                          aria-haspopup="dialog"
                          onClick={() =>
                            setOpenedMember((current) => (current === person.id ? null : person.id))
                          }
                        >
                          <Avatar name={person.name} size="small" />
                          <span>
                            {person.total ? `${index + 1}. ` : ''}
                            {person.name}
                          </span>
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        {person.total
                          ? `${person.completed} of ${person.total}`
                          : 'No commitments set'}
                      </td>
                      <td className="px-3 py-3">
                        {person.total
                          ? `${Math.round((person.completed / person.total) * 100)}%`
                          : '—'}
                      </td>
                      {data.activityAvailable ? (
                        <td className="px-3 py-3">
                          {person.recordedWork?.length ? (
                            <>
                              {formatMinutes(
                                person.recordedWork.reduce((sum, item) => sum + item.minutes, 0),
                              )}
                              {person.recordedWork.some((item) => item.running) ? (
                                <span className="block text-xs">Timer running</span>
                              ) : null}
                            </>
                          ) : (
                            'No time recorded'
                          )}
                        </td>
                      ) : null}
                      <td className="px-3 py-3">{person.blocked}</td>
                      <td className="px-3 py-3">{person.requests}</td>
                      <td className="px-3 py-3">{person.dueUncommitted.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {selectedMember ? (
            <SettingsDrawer
              title={`${selectedMember.name} · ${formatDate(data.workDate)}`}
              open
              closeLabel="Close member details"
              onClose={() => setOpenedMember(null)}
            >
              {error ? (
                <p role="alert" className="mb-3 text-sm text-[var(--color-status-alert)]">
                  {error}
                </p>
              ) : null}
              <div className="mb-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                <span>
                  {selectedMember.total
                    ? `${selectedMember.completed} of ${selectedMember.total} commitments completed`
                    : 'No commitments set'}
                </span>
                <span>
                  {selectedMember.blocked} blocked · {selectedMember.requests} requests
                </span>
                {selectedMember.recordedWork != null ? (
                  <span>
                    Recorded time{' '}
                    {formatMinutes(
                      selectedMember.recordedWork.reduce((sum, item) => sum + item.minutes, 0),
                    )}
                  </span>
                ) : null}
              </div>
              <MemberWork
                person={selectedMember}
                actorId={data.actorId}
                run={run}
                pending={pending}
              />
            </SettingsDrawer>
          ) : null}
        </>
      )}
    </section>
  );
}

function MemberWork({
  person,
  showHeading = true,
  actorId,
  run,
  pending,
}: {
  person: Data['people'][number];
  showHeading?: boolean;
  actorId: string;
  run: (work: () => Promise<{ error?: string }>) => void;
  pending: boolean;
}) {
  // On My Desk (no heading) the "My tasks" panel already lists due-today tasks that can be
  // committed, so only those that cannot be committed again are repeated here.
  const dueUncommitted = showHeading
    ? person.dueUncommitted
    : person.dueUncommitted.filter((task) => !task.canCommit);
  return (
    <div>
      {showHeading ? <h3 className="text-sm font-semibold">Commitments</h3> : null}
      <ul className={`${deskStyles.list} ${showHeading ? 'mt-2' : ''}`}>
        {person.commitments.map((row) => (
          <CommitmentRow
            key={row.id}
            row={row}
            activity={person.recordedWork?.find(
              (item) => item.kind === 'task' && item.itemId === row.taskId,
            )}
            own={person.id === actorId}
            run={run}
            pending={pending}
          />
        ))}
      </ul>
      {!person.commitments.length ? (
        showHeading ? (
          <p className="mt-3 text-sm text-[var(--color-ink-muted)]">No commitments set.</p>
        ) : (
          <div className={deskStyles.empty}>
            <span className={deskStyles.emptyIcon} aria-hidden="true">
              <Icon name="status" size={18} />
            </span>
            <span className={deskStyles.emptyTitle}>Plan your day</span>
            <span>No commitments yet. Search for a task above and add it to today.</span>
          </div>
        )
      ) : null}
      {dueUncommitted.length ? (
        <div className="mt-2 text-sm">
          <p className={deskStyles.sectionLabel}>Due today, uncommitted</p>
          <ul className={deskStyles.list}>
            {dueUncommitted.map((t) => (
              <li key={t.id} className={deskStyles.row}>
                <Link href={`/tasks/${t.id}`} className={deskStyles.rowTitle}>
                  <span className={deskStyles.rowNumber}>{t.number} · </span>
                  {t.title}
                </Link>
                {t.canCommit ? (
                  <button
                    type="button"
                    className={`${deskStyles.button} ${deskStyles.buttonQuiet}`}
                    disabled={pending}
                    onClick={() => run(() => commitTodayAction(t.id, person.id))}
                  >
                    Commit for today
                  </button>
                ) : (
                  <span className="text-xs text-[var(--color-ink-muted)]">
                    Commitment moved; task deadline unchanged
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {person.recordedWork == null ? (
        <p className="mt-4 text-sm text-[var(--color-ink-muted)]">
          Recorded work requires time reporting access.
        </p>
      ) : !showHeading &&
        !person.recordedWork.some(
          (item) =>
            item.kind !== 'task' || !person.commitments.some((row) => row.taskId === item.itemId),
        ) ? null : (
        <section className="mt-2" aria-label="Additional recorded work">
          <h3 className={deskStyles.sectionLabel}>Additional recorded work</h3>
          <p className="mb-1 text-xs text-[var(--color-ink-muted)]">
            Timers and logged time for this day. This does not measure online presence or change
            commitment completion.
          </p>
          {person.recordedWork.filter(
            (item) =>
              item.kind !== 'task' || !person.commitments.some((row) => row.taskId === item.itemId),
          ).length ? (
            <ul className={deskStyles.list}>
              {person.recordedWork
                .filter(
                  (item) =>
                    item.kind !== 'task' ||
                    !person.commitments.some((row) => row.taskId === item.itemId),
                )
                .map((item) => (
                  <li key={`${item.kind}:${item.itemId}`} className={deskStyles.row}>
                    <Link
                      className={deskStyles.rowTitle}
                      href={
                        item.kind === 'task'
                          ? `/tasks/${item.itemId}`
                          : `/support/tickets/${item.itemId}`
                      }
                    >
                      {item.number} · {item.title}
                    </Link>
                    <p className={deskStyles.rowMeta}>
                      {item.kind === 'task' ? 'Task' : 'Support request'} ·{' '}
                      {item.kind === 'ticket'
                        ? ((STATUS_LABELS as Record<string, string>)[item.status] ?? item.status)
                        : item.status}{' '}
                      · {formatMinutes(item.minutes)} recorded
                      {item.running ? ' · Timer running' : ''}
                    </p>
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      Last recorded {formatTimestamp(item.lastRecordedAt)}
                    </p>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="text-sm text-[var(--color-ink-muted)]">
              {person.recordedWork.length
                ? 'All recorded work belongs to the commitments above.'
                : 'No time recorded for this day.'}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
