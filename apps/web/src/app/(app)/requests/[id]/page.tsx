import { redirect } from 'next/navigation';

/** Preserve previously emailed internal signing links. */
export default async function LegacySignRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/approvals/${encodeURIComponent(id)}`);
}
