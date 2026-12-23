import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import LoginForm from '@/components/auth/LoginForm';

export const metadata = { title: 'ورود — پنل مدیریت Map.ir' };

export default async function LoginPage() {
  const session = await getServerSession(authOptions);
  if (session) redirect('/admin');
  const theme = cookies().get('panel-theme')?.value === 'map' ? 'map' : 'classic';
  return <div data-panel-theme={theme}><LoginForm /></div>;
}
