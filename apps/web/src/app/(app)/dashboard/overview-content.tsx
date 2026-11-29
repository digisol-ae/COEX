import Link from 'next/link';
import { Card, PageHeader } from '@/components/ui';
import type { MyOverview } from '@/modules/core/services/overview.service';

export function OverviewContent({ data }: { data: MyOverview }) {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Overview"
        description="Your work, responsibilities and the things that need your attention."
      />
      <p className="text-sm text-[var(--color-ink-muted)]">Welcome, {data.name}.</p>
      {data.actions.length ? (
        <section className="space-y-3" aria-labelledby="overview-attention">
          <h2 id="overview-attention" className="text-lg font-semibold">
            Needs your attention
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {data.actions.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="card-tint flex min-h-16 items-center gap-3 rounded-xl border border-[var(--color-line)] px-4 py-3 hover:border-[var(--color-line-strong)]"
              >
                <span className="text-2xl font-semibold tabular-nums">{item.count}</span>
                <span className="flex-1 text-sm font-medium">{item.label}</span>
                <span aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      {data.personal || data.requests ? (
        <section className="space-y-3" aria-labelledby="overview-your-work">
          <h2 id="overview-your-work" className="text-lg font-semibold">
            Your work
          </h2>
          {data.personal ? (
            <Card className="p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold">My Desk</h3>
                <Link className="text-sm underline underline-offset-4" href="/my-desk">
                  Open My Desk →
                </Link>
              </div>
              <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
                {[
                  ['Open tasks', data.personal.open],
                  ['Due today', data.personal.dueToday],
                  ['Overdue', data.personal.overdue],
                ].map(([label, count]) => (
                  <div key={String(label)}>
                    <dt className="text-xs text-[var(--color-ink-muted)]">{label}</dt>
                    <dd className="mt-1 text-xl font-semibold tabular-nums">{count}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-5 border-t border-[var(--color-line)] pt-3">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="text-sm font-medium">
                    My Focus{data.personal.focusCount ? ` · ${data.personal.focusCount}` : ''}
                  </h4>
                  {data.personal.focusCount > 3 ? (
                    <Link href="/my-desk" className="text-xs underline">
                      View all
                    </Link>
                  ) : null}
                </div>
                {data.personal.focus.length ? (
                  <ul className="mt-2 space-y-2">
                    {data.personal.focus.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          className="flex items-baseline gap-2 text-sm hover:underline"
                        >
                          <span className="text-xs text-[var(--color-ink-muted)]">{item.kind}</span>
                          <span>{item.title}</span>
                          <span aria-hidden="true" className="ml-auto">
                            ↗
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
                    Add a task or project to My Focus to keep it within reach.
                  </p>
                )}
              </div>
            </Card>
          ) : null}
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {data.requests ? (
              <Link href={data.requests.href} className="underline underline-offset-4">
                Sent requests · {data.requests.pending} pending
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}
      {data.team || data.support || data.payroll || data.admin ? (
        <section className="space-y-3" aria-labelledby="overview-responsibilities">
          <h2 id="overview-responsibilities" className="text-lg font-semibold">
            Your responsibilities
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {data.team ? (
              <Link href="/team/overview">
                <Card className="h-full p-5">
                  <h3 className="font-semibold">
                    Team Overview <span aria-hidden="true">→</span>
                  </h3>
                  <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                    {data.team.scoped
                      ? 'Your managed teams and projects'
                      : 'Work within your reporting access'}
                  </p>
                  <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
                    {[
                      ['Open', data.team.open],
                      ['Overdue', data.team.overdue],
                      ['Blocked', data.team.blocked],
                    ].map(([label, count]) => (
                      <div key={String(label)}>
                        <dt className="text-xs text-[var(--color-ink-muted)]">{label}</dt>
                        <dd className="text-xl font-semibold">{count}</dd>
                      </div>
                    ))}
                  </dl>
                </Card>
              </Link>
            ) : null}
            {data.support ? (
              <Link href="/support/tickets?scope=open">
                <Card className="h-full p-5">
                  <h3 className="font-semibold">
                    Support priorities <span aria-hidden="true">→</span>
                  </h3>
                  <p className="mt-3 text-sm">
                    {data.support.open} open · {data.support.unassigned} unassigned ·{' '}
                    {data.support.breached} past target
                  </p>
                </Card>
              </Link>
            ) : null}
            {data.payroll ? (
              <Link href="/payroll">
                <Card className="h-full p-5">
                  <h3 className="font-semibold">
                    Payroll workspace <span aria-hidden="true">→</span>
                  </h3>
                  <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
                    {[
                      data.payroll.prepare ? 'Preparation' : '',
                      data.payroll.approve ? 'Approval' : '',
                      data.payroll.pay ? 'Payment recording' : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <div className="mt-3 space-y-1 text-sm">
                    {data.payroll.prepare ? <p>{data.payroll.draftRuns} draft runs</p> : null}
                    {data.payroll.pay ? <p>{data.payroll.approvedRuns} approved runs</p> : null}
                  </div>
                </Card>
              </Link>
            ) : null}
            {data.admin ? (
              <Link href="/setup/members">
                <Card className="h-full p-5">
                  <h3 className="font-semibold">
                    Workspace administration <span aria-hidden="true">→</span>
                  </h3>
                  <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
                    {data.admin.invitations
                      ? `${data.admin.invitations} pending invitations`
                      : 'Manage member invitations and workspace access.'}
                  </p>
                </Card>
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}
      {!data.personal &&
      !data.requests &&
      !data.team &&
      !data.support &&
      !data.payroll &&
      !data.admin ? (
        <p className="text-sm text-[var(--color-ink-muted)]">
          No work modules are available in this workspace yet.
        </p>
      ) : null}
    </div>
  );
}
