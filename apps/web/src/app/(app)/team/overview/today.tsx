'use client';
import { SearchSelect } from '@/components/ui/search-select';

import focusStyles from '../../my-desk/focused-work.module.css';
import { TaskPicker } from '@/components/tasks/task-picker';
import { CalendarInput } from '@/components/ui/calendar-input';
import Link from 'next/link';
import { MemberTaskControls } from './member-task-controls';
import { Icon, IconButton } from '@/components/ui/icon-button';
import { SettingsDrawer } from '@/components/ui/settings-drawer';
import { formatMinutes } from '@coex/shared/time/week';
import { STATUS_LABELS } from '@/modules/tickets/labels';
import { Card } from '@/components/ui';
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
  canManage,
}: {
  row: Data['people'][number]['commitments'][number];
  own: boolean;
  canManage?: boolean;
  activity?: NonNullable<Data['people'][number]['recordedWork']>[number];
  pending: boolean;
  run: (work: () => Promise<{ error?: string }>) => void;
}) {
  const [mode, setMode] = useState<'block' | 'resolve' | 'request' | null>(null);
  const [reason, setReason] = useState('');
  const [date, setDate] = useState('');
  const change = (action: Parameters<typeof commitmentAction>[0]['action']) =>
    run(() => commitmentAction({ id: row.id, revision: row.revision, action, reason, date }));
  return (
    <li className="grid min-w-0 grid-cols-1 gap-x-3 border-t border-[var(--color-line)] py-2 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0">
        <Link
          className="block min-w-0 break-words text-sm font-medium leading-snug hover:underline"
          href={`/tasks/${row.taskId}`}
        >
          <span className="font-normal text-[var(--color-ink-muted)]">{row.number} · </span>
          {row.title}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-ink-muted)]">
          <span>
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
            {formatMinutes(activity.minutes)} recorded
            {activity.running ? ' · Timer running' : ''} ·{' '}
            {activity.running ? 'Started' : 'Recorded'} {formatTimestamp(activity.lastRecordedAt)}
          </p>
        ) : null}
        {row.blocker ? (
          <p className="mt-1 break-words text-sm text-[var(--color-status-warn)]">
            Blocked: {row.blocker}
          </p>
        ) : null}
        {row.requestStatus !== 'none' ? (
          <p className="mt-1 text-sm">
            Day change {row.requestStatus}: {formatDate(row.requestedDate)} · {row.requestReason}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-1 sm:self-start">
        {own && !row.movedTo ? (
          <>
            <IconButton
              icon={row.done ? 'restore' : 'status'}
              label={row.done ? 'Reopen my commitment' : 'Complete my commitment'}
              disabled={pending}
              onClick={() => change(row.done ? 'reopen' : 'complete')}
            />
            <IconButton
              icon="alert"
              label={row.blocker ? 'Edit or clear blocker' : 'Flag a blocker'}
              className={`!h-11 !w-11 ${row.blocker ? 'text-[var(--color-status-warn)]' : ''}`}
              aria-expanded={mode === 'block'}
              disabled={pending}
              onClick={() => {
                setMode(mode === 'block' ? null : 'block');
                setReason(row.blocker);
              }}
            />
            {!row.done && !row.removed && row.requestStatus !== 'pending' ? (
              <IconButton
                icon="calendar"
                label="Request another day"
                className="!h-11 !w-11"
                aria-expanded={mode === 'request'}
                disabled={pending}
                onClick={() => {
                  setMode(mode === 'request' ? null : 'request');
                  setReason('');
                }}
              />
            ) : null}
            <IconButton
              icon={row.removed ? 'restore' : 'close'}
              label={row.removed ? 'Restore commitment' : 'Remove commitment from today'}
              className="!h-11 !w-11"
              disabled={pending}
              onClick={() => change(row.removed ? 'restore' : 'remove')}
            />
          </>
        ) : null}
        {!own && canManage && row.blocker && !row.done && !row.removed && !row.movedTo ? (
          <IconButton
            icon="status"
            label="Resolve blocker with a note"
            disabled={pending}
            aria-expanded={mode === 'resolve'}
            onClick={() => {
              setMode(mode === 'resolve' ? null : 'resolve');
              setReason('');
            }}
          />
        ) : null}
        {!own && row.requestStatus === 'pending' ? (
          <>
            <IconButton
              icon="status"
              label="Accept new day"
              disabled={pending}
              onClick={() => change('accept')}
            />
            <IconButton
              icon="close"
              label="Keep current day"
              disabled={pending}
              onClick={() => change('decline')}
            />
          </>
        ) : null}
      </div>
      {mode ? (
        <form
          className="col-span-full mt-2 flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            change(mode);
          }}
        >
          {mode === 'request' ? (
            <label className="text-sm">
              New day{' '}
              <CalendarInput
                aria-label="Requested day"
                className={`${control} min-h-11`}
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          ) : null}
          <label className="min-w-0 grow text-sm">
            {mode === 'block' ? 'Blocker' : mode === 'resolve' ? 'Resolution' : 'Reason'}{' '}
            <input
              className={`${control} min-h-11 w-full`}
              required={mode !== 'block'}
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <div className="flex gap-2">
            <IconButton
              icon={mode === 'request' ? 'calendar' : 'status'}
              type="submit"
              label={
                mode === 'request'
                  ? 'Request another day'
                  : mode === 'resolve'
                    ? 'Resolve blocker'
                    : row.blocker && !reason.trim()
                      ? 'Clear blocker'
                      : 'Save blocker'
              }
              disabled={pending}
            />
            <IconButton
              icon="close"
              label="Cancel changes"
              disabled={pending}
              onClick={() => setMode(null)}
            />
          </div>
        </form>
      ) : null}
      {row.history.length > 1 ? (
        <details className="col-span-full mt-1 text-xs text-[var(--color-ink-muted)]">
          <summary className="cursor-pointer">History</summary>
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
  const [attention, setAttention] = useState<
    'all' | 'blocked' | 'no-plan' | 'requests' | 'overdue' | 'review'
  >('all');
  const [layout, setLayout] = useState<'cards' | 'list' | null>(data.viewPreference ?? null);
  const [openedMember, setOpenedMember] = useState<string | null>(null);
  const [showAttention, setShowAttention] = useState(false);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('attention');
  const [showAllCompletion, setShowAllCompletion] = useState(false);
  const taskCount = (person: Data['people'][number], key: 'overdue' | 'reviewPending') =>
    (person.managementTasks ?? []).filter((task) => task[key]).length;
  const attentionCount = (person: Data['people'][number]) =>
    person.blocked +
    person.requests +
    taskCount(person, 'overdue') +
    taskCount(person, 'reviewPending') +
    person.dueUncommitted.length +
    Number(!person.total);
  const rankedAll = [...data.people].sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name);
    if (sort === 'attention')
      return attentionCount(b) - attentionCount(a) || a.name.localeCompare(b.name);
    if (sort === 'overdue')
      return taskCount(b, 'overdue') - taskCount(a, 'overdue') || a.name.localeCompare(b.name);

    if (!a.total || !b.total)
      return Number(Boolean(b.total)) - Number(Boolean(a.total)) || a.name.localeCompare(b.name);
    return (
      b.completed / b.total - a.completed / a.total ||
      b.completed - a.completed ||
      a.name.localeCompare(b.name)
    );
  });
  const ranked = rankedAll
    .filter(
      (person) =>
        !search.trim() ||
        [
          person.name,
          ...(person.managementTasks ?? []).map(
            (task) => `${task.number} ${task.title} ${task.project}`,
          ),
        ].some((value) => value.toLowerCase().includes(search.trim().toLowerCase())),
    )
    .filter(
      (person) =>
        attention === 'all' ||
        (attention === 'overdue'
          ? taskCount(person, 'overdue') > 0
          : attention === 'review'
            ? taskCount(person, 'reviewPending') > 0
            : attention === 'blocked'
              ? person.blocked > 0
              : attention === 'no-plan'
                ? !person.total
                : person.requests > 0),
    );
  const visibleMembers = sort === 'completion' && !showAllCompletion ? ranked.slice(0, 10) : ranked;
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
        personal ? `${focusStyles.panel} ${focusStyles.commitments} space-y-3` : 'space-y-4'
      }
    >
      {personal ? (
        <header className={`${focusStyles.header} !mb-0 !gap-3`}>
          <span className={focusStyles.symbol} aria-hidden="true">
            <Icon name="status" size={24} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold tracking-tight">Today’s commitments</h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-ink-muted)]">
              <span>{formatDate(data.workDate)}</span>
              {total ? (
                <span className={focusStyles.count}>
                  {completed}/{total} done · {Math.round((completed / total) * 100)}%
                </span>
              ) : null}
              {recordedMinutes || running ? (
                <span>
                  {formatMinutes(recordedMinutes)} recorded{running ? ` · ${running} running` : ''}
                </span>
              ) : null}
            </div>
          </div>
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
              ['requests', `Requests (${requests})`],
              [
                'overdue',
                `Overdue (${data.people.reduce((sum, person) => sum + taskCount(person, 'overdue'), 0)})`,
              ],
              [
                'review',
                `Review (${data.people.reduce((sum, person) => sum + taskCount(person, 'reviewPending'), 0)})`,
              ],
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
      {!personal ? (
        <section aria-label="Needs attention" className="space-y-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">
              Needs attention · {rankedAll.filter((person) => attentionCount(person) > 0).length}
            </h3>
            {rankedAll.filter((person) => attentionCount(person) > 0).length > 5 ? (
              <IconButton
                icon={showAttention ? 'previous' : 'queue'}
                label={showAttention ? 'Show five attention items' : 'Show all attention items'}
                aria-expanded={showAttention}
                onClick={() => setShowAttention(!showAttention)}
              />
            ) : null}
            <IconButton
              icon="info"
              label="Open a member to resolve blockers, assign work, change task priority or deadline, and review delivery. Counts can overlap when a task has several issues."
            />
          </div>
          {rankedAll.filter((person) => attentionCount(person) > 0).length ? (
            <ul className="divide-y divide-[var(--color-line)]">
              {rankedAll
                .filter((person) => attentionCount(person) > 0)
                .slice(0, showAttention ? undefined : 5)
                .map((person) => (
                  <li key={person.id} className="flex items-center gap-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <b>{person.name}</b>
                      <span className="ml-3 inline-flex flex-wrap gap-x-3 text-xs text-[var(--color-ink-muted)]">
                        {taskCount(person, 'overdue') ? (
                          <span className="text-[var(--color-status-alert)]">
                            {taskCount(person, 'overdue')} overdue
                          </span>
                        ) : null}
                        {person.blocked ? <span>{person.blocked} blocked</span> : null}
                        {taskCount(person, 'reviewPending') ? (
                          <span>{taskCount(person, 'reviewPending')} awaiting review</span>
                        ) : null}
                        {person.requests ? <span>{person.requests} requests</span> : null}
                        {person.dueUncommitted.length ? (
                          <span>{person.dueUncommitted.length} due, uncommitted</span>
                        ) : null}
                        {!person.total ? <span>No commitments</span> : null}
                      </span>
                    </span>
                    <IconButton
                      icon="open"
                      label={`Manage ${person.name}'s work`}
                      aria-haspopup="dialog"
                      onClick={() => setOpenedMember(person.id)}
                    />
                  </li>
                ))}
            </ul>
          ) : (
            <p className="text-sm text-[var(--color-ink-muted)]">Nothing needs attention.</p>
          )}
        </section>
      ) : null}
      {personal ? (
        <form
          className="grid w-full max-w-xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2"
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
          />
          <IconButton
            icon="add"
            label="Add selected task to today's commitments"
            className="!h-11 !w-11 border-[var(--color-line)]"
            disabled={pending || !selected}
            type="submit"
          />
        </form>
      ) : (
        <details className="text-sm">
          <summary
            aria-label="Assign for today"
            data-tooltip="Assign a task to a reporting member for today"
            className="has-tooltip inline-flex h-8 w-8 cursor-pointer list-none items-center justify-center rounded-[var(--radius-control)] text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]"
          >
            <Icon name="add" />
          </summary>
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
              <IconButton
                icon="add"
                type="submit"
                label="Assign selected task for today"
                disabled={pending || !selected || !memberId}
              />
            </form>
          </div>
        </details>
      )}
      {error && !selectedMember ? (
        <p role="alert" className="text-sm text-[var(--color-status-alert)]">
          {error}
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
                  <IconButton
                    icon="status"
                    label="Accept new day"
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
                  />
                  <IconButton
                    icon="close"
                    label="Keep current day"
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
                  />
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
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-auto text-sm font-semibold">Members · {ranked.length}</h3>
            <input
              aria-label="Search members, projects or tasks"
              placeholder="Search members or work"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="min-w-0 rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] px-2 py-1 text-sm"
            />
            <SearchSelect
              aria-label="Sort team members"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              className="rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] px-2 py-1 text-sm"
            >
              <option value="attention">Needs attention</option>
              <option value="overdue">Overdue</option>
              <option value="name">Name</option>
              <option value="completion">Completion</option>
            </SearchSelect>
            <IconButton
              icon="info"
              label="All reporting members are included. Completion is completed commitments divided by the original daily total, including moved and removed entries. It is not an employee performance score. Task details follow your project and private-folder access."
            />
          </div>
          {sort === 'completion' && ranked.length > 10 ? (
            <div className="flex items-center gap-2 text-xs text-[var(--color-ink-muted)]">
              <span>
                {showAllCompletion
                  ? `All ${ranked.length} members`
                  : 'Top 10 by commitment completion'}
              </span>
              <IconButton
                icon={showAllCompletion ? 'previous' : 'queue'}
                label={
                  showAllCompletion
                    ? 'Show top 10 by completion'
                    : `View all ${ranked.length} members`
                }
                aria-expanded={showAllCompletion}
                onClick={() => setShowAllCompletion((value) => !value)}
              />
            </div>
          ) : null}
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
            <div className="flex items-center gap-2 text-sm text-[var(--color-ink-muted)]">
              <span>Choose a view.</span>
              <IconButton
                icon="info"
                label="Choose Card view or List view. Your choice will be saved to your account."
              />
            </div>
          ) : layout === 'cards' ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visibleMembers.map((person) => (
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
                        {(person.managementTasks ?? []).filter((task) => task.overdue).length ? (
                          <Icon name="alert" />
                        ) : null}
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
                      <span>{taskCount(person, 'overdue')} overdue</span>
                      <span>{taskCount(person, 'reviewPending')} review</span>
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
                    <span className="mt-3 block text-xs font-medium">Manage work →</span>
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
                    <th className="px-3 py-3">Overdue</th>
                    <th className="px-3 py-3">Review</th>
                    {data.activityAvailable ? <th className="px-3 py-3">Recorded work</th> : null}
                    <th className="px-3 py-3">Blocked</th>
                    <th className="px-3 py-3">Requests</th>
                    <th className="px-3 py-3">Due today, uncommitted</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleMembers.map((person) => (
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
                          <span>{person.name}</span>
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        {person.total
                          ? `${person.completed} of ${person.total}`
                          : 'No commitments set'}
                      </td>
                      <td className="px-3 py-3 text-[var(--color-status-alert)]">
                        {taskCount(person, 'overdue') || '—'}
                      </td>
                      <td className="px-3 py-3">{taskCount(person, 'reviewPending') || '—'}</td>
                      {data.activityAvailable ? (
                        <td className="px-3 py-3">
                          {person.recordedWork?.length ? (
                            <>
                              {formatMinutes(
                                person.recordedWork.reduce((sum, item) => sum + item.minutes, 0),
                              )}
                              {person.recordedWork.some((item) => item.running) ? (
                                <span className="block max-w-48 text-xs">
                                  {person.recordedWork
                                    .filter((item) => item.running)
                                    .map((item) => `${item.number} · ${item.title}`)
                                    .join(', ')}
                                </span>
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
              <div className="mb-3 flex flex-wrap gap-x-3 text-xs text-[var(--color-ink-muted)]">
                <span>{selectedMember.commitments.filter((row) => row.movedTo).length} moved</span>
                <span>
                  {selectedMember.commitments.filter((row) => row.removed).length} removed
                </span>
                <span>
                  {
                    selectedMember.commitments.filter(
                      (row) => !row.done && !row.movedTo && !row.removed,
                    ).length
                  }{' '}
                  remaining
                </span>
              </div>
              <MemberTaskControls person={selectedMember} data={data} run={run} pending={pending} />
              <MemberWork
                person={selectedMember}
                actorId={data.actorId}
                canManage={data.canManage}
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
  canManage,
  run,
  pending,
}: {
  person: Data['people'][number];
  showHeading?: boolean;
  actorId: string;
  canManage?: boolean;
  run: (work: () => Promise<{ error?: string }>) => void;
  pending: boolean;
}) {
  return (
    <div>
      {showHeading ? <h3 className="text-sm font-semibold">Commitments</h3> : null}
      <ul className={showHeading ? 'mt-2' : ''}>
        {person.commitments.map((row) => (
          <CommitmentRow
            key={row.id}
            row={row}
            activity={person.recordedWork?.find(
              (item) => item.kind === 'task' && item.itemId === row.taskId,
            )}
            own={person.id === actorId}
            canManage={canManage}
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
                <IconButton
                  icon="add"
                  label="Commit for today"
                  disabled={pending}
                  onClick={() => run(() => commitTodayAction(t.id, person.id))}
                />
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
      ) : !showHeading &&
        !person.recordedWork.some(
          (item) =>
            item.kind !== 'task' || !person.commitments.some((row) => row.taskId === item.itemId),
        ) ? null : (
        <section
          className="mt-5 space-y-2 border-t border-[var(--color-line)] pt-4"
          aria-label="Additional recorded work"
        >
          <h3 className="text-sm font-semibold">Additional recorded work</h3>
          <IconButton
            icon="info"
            label="Timers and logged time for this day. Recorded time does not measure online presence or change commitment completion."
          />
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
                      {item.running ? 'Timer started' : 'Last recorded'}{' '}
                      {formatTimestamp(item.lastRecordedAt)}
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
