import Link from 'next/link';
export function TeamOverviewTabs({
  active,
  showActivity,
}: {
  active: 'overview' | 'activity';
  showActivity: boolean;
}) {
  return (
    <nav
      aria-label="Team Overview views"
      className="mb-5 flex gap-2 border-b border-[var(--color-line)]"
    >
      {[
        { href: '/team/overview', label: 'Workload', key: 'overview' },
        ...(showActivity ? [{ href: '/time/activity', label: 'Activity', key: 'activity' }] : []),
      ].map((tab) => (
        <Link
          key={tab.key}
          prefetch={false}
          href={tab.href}
          aria-current={active === tab.key ? 'page' : undefined}
          className={`border-b-2 px-3 py-3 text-sm ${active === tab.key ? 'border-[var(--color-brand-red)] font-semibold' : 'border-transparent text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'}`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
