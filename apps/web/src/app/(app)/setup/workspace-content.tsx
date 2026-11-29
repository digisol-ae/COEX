import { notFound } from 'next/navigation';
import { requireStaffUser } from '@/lib/session';
import { GROUPS, navigationItemAllowed } from '@/components/navigation/navigation';
import { SetupWorkspace } from '@/components/navigation/setup-workspace';
import Queues from './queues/page';
import Tutorials from './tutorials/page';
import Email from './email/page';
import Pipeline from './pipeline/page';
import WhatsApp from './whatsapp/page';
import Replies from './canned-replies/page';
import Tenant from './tenant/page';
import Fields from './fields/page';
import Tenants from './tenants/page';
import DataTransfer from './data-transfer/page';
import WhatsNewManagement from './whats-new/page';
import Members from './members/page';
import ClientAccounts from './client-accounts/page';
const PAGES = {
  members: Members,
  'client-accounts': ClientAccounts,
  'whats-new': WhatsNewManagement,
  queues: Queues,
  tutorials: Tutorials,
  email: Email,
  pipeline: Pipeline,
  whatsapp: WhatsApp,
  'canned-replies': Replies,
  tenant: Tenant,
  fields: Fields,
  tenants: Tenants,
  'data-transfer': DataTransfer,
};
export async function setupTabs() {
  const user = await requireStaffUser();
  return GROUPS.filter((group) => ['setup', 'website'].includes(group.id))
    .flatMap((group) => group.items)
    .filter((tab) => tab.href.startsWith('/setup/'))
    .filter((tab) => navigationItemAllowed(tab, user.permissions, user.role));
}
export async function SetupContent({ section }: { section?: string }) {
  const tabs = await setupTabs();
  const selected = section ?? tabs[0]?.href.split('/').pop();
  if (!selected || !tabs.some((tab) => tab.href === `/setup/${selected}`) || !(selected in PAGES))
    notFound();
  const Page = PAGES[selected as keyof typeof PAGES];
  return <Page />;
}
export async function SetupPopup({ section }: { section?: string }) {
  return (
    <SetupWorkspace tabs={await setupTabs()}>
      <SetupContent section={section} />
    </SetupWorkspace>
  );
}
