import { withAuth } from 'next-auth/middleware';

// API handlers return JSON 401/403 responses through requireAccess.
export default withAuth({ pages: { signIn: '/login' } });

export const config = {
  matcher: ['/admin/:path*'],
};
