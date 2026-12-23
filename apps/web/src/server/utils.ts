'use server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { db } from '@/server/db';

export async function emailExists(email: string) {
  const currentUser = await db.user.findUnique({
    where: { email },
    select: { id: true },
  });

  return !!currentUser;
}

/**
 * Returns the provider the signed-in user registered with, e.g. "credential".
 */
export async function getLoginMethod() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const account = await db.account.findFirst({
    where: { userId: session.user.id },
    select: { providerId: true },
  });

  return account?.providerId ?? null;
}
