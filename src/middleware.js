export { default } from 'next-auth/middleware';

export const config = {
  matcher: ['/admin/:path*', '/api/users/:path*', '/api/services/:path*', '/api/sales/:path*'],
};
