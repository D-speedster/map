import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { PanelThemeProvider } from '@/components/layout/PanelTheme';
import SessionProvider from './SessionProvider';

export default async function AdminRootLayout({ children }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/login');
  const theme = cookies().get('panel-theme')?.value;
  return (
    <SessionProvider session={session}>
      <PanelThemeProvider initialTheme={theme}>{children}</PanelThemeProvider>
    </SessionProvider>
  );
}
