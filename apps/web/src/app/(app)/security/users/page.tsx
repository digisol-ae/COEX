import { redirect } from 'next/navigation';
import { requireUserAdministrator } from '@/lib/session';

/** Retain old bookmarks without keeping account management in the Team area. */
export default async function LegacyUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>;
}) {
  await requireUserAdministrator();
  const { kind } = await searchParams;
  redirect(kind === 'customers' ? '/setup/client-accounts' : '/setup/members');
}
