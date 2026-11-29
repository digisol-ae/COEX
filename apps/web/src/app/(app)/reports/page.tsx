import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireStaffUser } from '@/lib/session';
import { navigationItemAllowed, REPORTS } from '@/components/navigation/navigation';
import { PageHeader } from '@/components/ui';

export const metadata = { title: 'Reports Overview · Worktello' };
const descriptions: Record<string, string> = {
  '/time/report': 'Review recorded time across your team and its work.',
  '/support/metrics': 'Review support workload, responses and request progress.',
  '/payroll/reports': 'Review payroll costs, paid runs, leave balances and outstanding loans.',
  '/time/activity': 'See where team time is going across tasks and support requests.',
};

export default async function ReportsPage() {
  const actor = await requireStaffUser();
  const reports = REPORTS.filter((item) =>
    navigationItemAllowed(item, actor.permissions, actor.role),
  );
  if (!reports.length) notFound();
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        title="Reports Overview"
        description="Review your team's work, support and payroll in one place."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {reports.map((report) => (
          <Link
            key={report.href}
            href={report.href}
            prefetch={false}
            className="group card-tint rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6 transition-colors hover:border-[var(--color-brand-red)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-brand-red)]"
          >
            <h2 className="text-lg font-semibold">{report.label}</h2>
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
              {descriptions[report.href]}
            </p>
            <span className="mt-5 inline-block text-sm font-semibold text-[var(--color-brand-red)]">
              Open report →
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
