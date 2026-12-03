import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import SessionProvider from './SessionProvider';

export default async function AdminRootLayout({ children }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/login');
  return <SessionProvider session={session}>{children}</SessionProvider>;
}
