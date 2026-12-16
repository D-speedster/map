import CredentialsProvider from 'next-auth/providers/credentials';
import { prisma } from './prisma';
import bcrypt from 'bcryptjs';

export const authOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        username: { label: 'Username', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) {
          throw new Error('نام کاربری و رمز عبور الزامی است');
        }

        const user = await prisma.adminUser.findFirst({
          where: {
            OR: [
              { username: credentials.username },
              { email: credentials.username },
            ],
            isActive: true,
          },
          include: { role: true },
        });

        if (!user) {
          throw new Error('نام کاربری یا رمز عبور اشتباه است');
        }

        const isValid = await bcrypt.compare(credentials.password, user.password);
        if (!isValid) {
          throw new Error('نام کاربری یا رمز عبور اشتباه است');
        }

        return {
          id: user.id,
          username: user.username,
          email: user.email,
          fullName: user.fullName,
          role: user.role.name,
        };
      },
    }),
  ],
  session: {
    strategy: 'jwt',
    maxAge: 8 * 60 * 60, // 8 hours
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.username = user.username;
        token.fullName = user.fullName;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (!token?.id) return null;
      const user = await prisma.adminUser.findUnique({
        where: { id: token.id },
        select: {
          id: true, username: true, fullName: true, email: true, isActive: true,
          role: {
            select: {
              name: true,
              permissions: { select: { permission: { select: { name: true } } } },
            },
          },
        },
      });
      if (!user?.isActive) return null;
      session.user = {
        id: user.id, username: user.username, fullName: user.fullName, email: user.email,
        role: user.role.name,
        permissions: user.role.permissions.map(({ permission }) => permission.name),
      };
      return session;
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  secret: process.env.NEXTAUTH_SECRET,
};
