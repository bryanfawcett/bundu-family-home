import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { validateSessionJWT } from '@/lib/auth/stytch-server';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Check authentication
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('stytch_session');

  if (!sessionCookie) {
    redirect('/login?redirect=/admin');
  }

  // Validate session and get user info
  const user = await validateSessionJWT(sessionCookie.value);

  if (!user) {
    redirect('/login?redirect=/admin');
  }

  // TODO: Check if user has stytch_admin role
  // This will be implemented when we add proper role checking
  // For now, allow all authenticated users to access admin

  return (
    <div className="flex min-h-screen w-full flex-col">
      {children}
    </div>
  );
}
