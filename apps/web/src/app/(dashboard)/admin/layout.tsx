import { isAdmin } from '@credy/schemas';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/lib/auth';

/**
 * Guards every page under /admin. The check runs on the server on each
 * request, so hiding the sidebar links is only cosmetic.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({ headers: await headers() });

  // Signed out: the dashboard shows the sign-in popup.
  if (!session) redirect('/dashboard');
  // Signed in but not an admin: act as if the page does not exist.
  if (!isAdmin(session.user)) notFound();

  return children;
}
