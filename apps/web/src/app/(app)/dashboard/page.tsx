import { asUser, requireStaffUser } from '@/lib/session';
import { loadMyOverview } from '@/modules/core/services/overview.service';
import { OverviewContent } from './overview-content';

export const metadata = { title: 'Overview · Worktello' };
export default async function DashboardPage() {
  const actor = await requireStaffUser();
  const data = await asUser(actor, loadMyOverview);
  return <OverviewContent data={data} />;
}
