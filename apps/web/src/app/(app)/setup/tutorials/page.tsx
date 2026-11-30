import { WalkthroughManager } from './walkthrough-manager';
import { walkthroughManagement } from '@/modules/tutorials/walkthrough.service';
import { tutorialView } from '@/modules/tutorials/service';
import { asUser, requirePermission } from '@/lib/session';
import { PageHeader } from '@/components/ui';
import { TutorialManager } from './tutorial-manager';
export const metadata = { title: 'Tutorials · Worktello' };
export default async function TutorialsPage() {
  const actor = await requirePermission('tenant.manage');
  const initialTutorial = await asUser(actor, () => tutorialView(true));
  const walkthroughs = await asUser(actor, walkthroughManagement);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Tutorials"
        description="Manage module walkthroughs and workspace video tutorials."
      />
      <WalkthroughManager initial={walkthroughs} />
      <h2 className="mb-3 text-lg font-semibold">Workspace video tutorial</h2>
      <TutorialManager initialTutorial={initialTutorial} />
    </div>
  );
}
