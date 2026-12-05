'use client';
import { CalendarInput } from '@/components/ui/calendar-input';
import Link from 'next/link';
import { IconButton } from '@/components/ui/icon-button';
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
  return (
    <li className="border-t border-[var(--color-line)] py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Link className="font-medium hover:underline" href={`/tasks/${row.taskId}`}>
          {row.number} · {row.title}
        </Link>
        <span className="text-xs text-[var(--color-ink-muted)]">
          {row.project} ·{' '}
          {row.done
            ? 'Completed'
            : row.movedTo
              ? `Moved to ${formatDate(row.movedTo)}`
              : row.removed
                ? 'Removed — retained in daily total'
                : row.status}
        </span>
        {row.dueDate ? <span className="text-xs">Due {formatDate(row.dueDate)}</span> : null}
      </div>
      {activity ? (
        <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
          Recorded time {formatMinutes(activity.minutes)}
          {activity.running ? ' · Timer running' : ''} · Last recorded{' '}
          {formatTimestamp(activity.lastRecordedAt)}
        </p>
      ) : null}
      {row.blocker ? (
        <p className="mt-1 text-sm text-[var(--color-status-warn)]">Blocked: {row.blocker}</p>
      ) : null}
      {row.requestStatus !== 'none' ? (
        <p className="mt-1 text-sm">
          Day change {row.requestStatus}: {formatDate(row.requestedDate)} · {row.requestReason}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-2">
        {own && !row.movedTo ? (
          <>
            <button
              className={control}
              disabled={pending}
              onClick={() => change(row.done ? 'reopen' : 'complete')}
            >
              {row.done ? 'Reopen my commitment' : 'Complete my commitment'}
            </button>
            <button
              className={control}
              disabled={pending}
              onClick={() => {
                setMode('block');
                setReason(row.blocker);
              }}
            >
              Flag / clear blocker
            </button>
            {!row.done && !row.removed && row.requestStatus !== 'pending' ? (
              <button
                className={control}
                disabled={pending}
                onClick={() => {
                  setMode('request');
                  setReason('');
                }}
              >
                Request another day
              </button>
            ) : null}
            <button
              className={control}
              disabled={pending}
              onClick={() => change(row.removed ? 'restore' : 'remove')}
            >
              {row.removed ? 'Restore' : 'Remove'}
            </button>
          </>
        ) : null}
        {!own && row.requestStatus === 'pending' ? (
          <>
            <button className={control} disabled={pending} onClick={() => change('accept')}>
              Accept new day
            </button>
            <button className={control} disabled={pending} onClick={() => change('decline')}>
              Keep current day
            </button>
          </>
        ) : null}
      </div>
      {mode ? (
        <form
          className="mt-2 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            change(mode);
          }}
        >
          {mode === 'request' ? (
            <label className="text-sm">
              Requested day{' '}
              <CalendarInput
                aria-label="Requested day"
                className={control}
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          ) : null}
          <label className="grow text-sm">
            {mode === 'block' ? 'Blocker (leave blank to clear)' : 'Reason'}{' '}
            <input
              className={`${control} w-full`}
              required={mode === 'request'}
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <button className={control} disabled={pending}>
            Save
          </button>
          <button className={control} type="button" onClick={() => setMode(null)}>
            Cancel
          </button>
        </form>
      ) : null}
      {row.history.length > 1 ? (
        <details className="mt-2 text-xs text-[var(--color-ink-muted)]">
          <summary className="cursor-pointer">Commitment history</summary>
          <ul>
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
    <section aria-label={personal ? "Today's commitments" : 'Team Today'} className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <h2 className="text-lg font-semibold">{personal ? "Today's commitments" : 'Today'}</h2>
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
      {total ? (
        <progress
          aria-label="Commitment completion"
          value={completed}
          max={total}
          className="block h-1 w-full accent-[var(--color-status-ok)]"
        />
      ) : null}
      {personal ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (selected && (personal || memberId))
              run(() => commitTodayAction(selected, personal ? undefined : memberId));
          }}
        >
          {!personal ? (
            <select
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
            </select>
          ) : null}
          <select
            className={`${control} max-w-full`}
            aria-label="Task to commit today"
            required
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">Choose a task</option>
            {data.availableTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.number} · {t.title}
                {personal && !t.assigned ? ' (assign to me)' : ''}
              </option>
            ))}
          </select>
          <button className={control} disabled={pending || !selected || (!personal && !memberId)}>
            {personal ? 'Assign to me & commit today' : 'Assign & commit for today'}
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
                <select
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
                </select>
              ) : null}
              <select
                className={`${control} max-w-full`}
                aria-label="Task to commit today"
                required
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
              >
                <option value="">Choose a task</option>
                {data.availableTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.number} · {t.title}
                    {personal && !t.assigned ? ' (assign to me)' : ''}
                  </option>
                ))}
              </select>
              <button
                className={control}
                disabled={pending || !selected || (!personal && !memberId)}
              >
                {personal ? 'Assign to me & commit today' : 'Assign & commit for today'}
              </button>
            </form>
          </div>
        </details>
      )}
      {error && !selectedMember ? (
        <p role="alert" className="text-sm text-[var(--color-status-alert)]">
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
  actorId,
  run,
  pending,
}: {
  person: Data['people'][number];
  actorId: string;
  run: (work: () => Promise<{ error?: string }>) => void;
  pending: boolean;
}) {
  return (
    <div>
      <h3 className="text-sm font-semibold">Commitments</h3>
      <ul className="mt-3">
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
      {person.dueUncommitted.length ? (
        <div className="mt-2 text-sm">
          <p className="font-medium">Due today, uncommitted</p>
          {person.dueUncommitted.map((t) => (
            <div key={t.id} className="mt-1 flex flex-wrap items-center gap-3">
              <Link href={`/tasks/${t.id}`} className="hover:underline">
                {t.number} · {t.title}
              </Link>
              {t.canCommit ? (
                <button
                  className={control}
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
            </div>
          ))}
        </div>
      ) : null}

      {person.recordedWork == null ? (
        <p className="mt-4 text-sm text-[var(--color-ink-muted)]">
          Recorded work requires time reporting access.
        </p>
      ) : (
        <section
          className="mt-5 space-y-2 border-t border-[var(--color-line)] pt-4"
          aria-label="Additional recorded work"
        >
          <h3 className="text-sm font-semibold">Additional recorded work</h3>
          <p className="text-xs text-[var(--color-ink-muted)]">
            Timers and logged time for this day. This does not measure online presence or change
            commitment completion.
          </p>
          {person.recordedWork.filter(
            (item) =>
              item.kind !== 'task' || !person.commitments.some((row) => row.taskId === item.itemId),
          ).length ? (
            <ul className="divide-y divide-[var(--color-line)]">
              {person.recordedWork
                .filter(
                  (item) =>
                    item.kind !== 'task' ||
                    !person.commitments.some((row) => row.taskId === item.itemId),
                )
                .map((item) => (
                  <li key={`${item.kind}:${item.itemId}`} className="py-3 text-sm">
                    <Link
                      className="font-medium hover:underline"
                      href={
                        item.kind === 'task'
                          ? `/tasks/${item.itemId}`
                          : `/support/tickets/${item.itemId}`
                      }
                    >
                      {item.number} · {item.title}
                    </Link>
                    <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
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
      {!person.commitments.length ? (
        <p className="mt-3 text-sm text-[var(--color-ink-muted)]">No commitments set.</p>
      ) : null}
    </div>
  );
}
