import { asUser, getSignedInUser } from '@/lib/session';
import {
  listStaffNotifications,
  markStaffNotificationsRead,
} from '@/modules/core/services/staff-notification.service';

export async function GET() {
  const user = await getSignedInUser();
  if (!user || user.role === 'client_contact')
    return Response.json({ error: 'Not allowed.' }, { status: 403 });
  return Response.json(
    { items: await asUser(user, listStaffNotifications) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
export async function POST(request: Request) {
  const user = await getSignedInUser();
  if (!user || user.role === 'client_contact')
    return Response.json({ error: 'Not allowed.' }, { status: 403 });
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return Response.json({ error: 'Not allowed.' }, { status: 403 });
  const data = await request.json().catch(() => null);
  if (!Array.isArray(data?.ids) || data.ids.some((id: unknown) => typeof id !== 'string'))
    return Response.json({ error: 'Invalid notification IDs.' }, { status: 400 });
  await asUser(user, () => markStaffNotificationsRead(data.ids));
  return Response.json({ saved: true });
}
