import { requireStaffUser } from '@/lib/session';
import { PayrollNavigation } from './payroll-navigation';

export default async function PayrollLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireStaffUser();
  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <PayrollNavigation canReadAll={actor.permissions.includes('payroll.read.all')} />
      <div data-walkthrough="payroll-section">{children}</div>
    </div>
  );
}
