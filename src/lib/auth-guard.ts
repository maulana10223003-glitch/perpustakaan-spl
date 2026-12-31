import { getServerSession } from 'next-auth';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { Role } from '@prisma/client';
import { authOptions } from './auth';

export const getSession = cache(async () => {
  return getServerSession(authOptions);
});

export async function requireSession() {
  const session = await getSession();
  if (!session?.user) redirect('/login');
  return session;
}

export async function requireRole(roles: Role[]) {
  const session = await requireSession();
  if (!roles.includes(session.user.role)) redirect('/');
  return session;
}
