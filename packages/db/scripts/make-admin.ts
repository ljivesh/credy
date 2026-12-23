// Makes an existing user an admin: `pnpm db:make-admin <email>`.
// There is no sign-up path to admin, so the first admin is made here.
// Later admins can be promoted by an admin through better-auth's
// /api/auth/admin/set-role endpoint.
import path from 'node:path';
import { createPrismaClient } from '@credy/db';
import { config } from 'dotenv';

config({
  path: path.resolve(import.meta.dirname, '../../../.env'),
  quiet: true,
});

const email = process.argv[2]?.trim().toLowerCase();
if (!email) throw new Error('Usage: pnpm db:make-admin <email>');

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is not set');

const db = createPrismaClient(databaseUrl);
try {
  const { count } = await db.user.updateMany({
    where: { email },
    data: { role: 'admin' },
  });
  if (count === 0) {
    console.error(`No user with the email ${email}. Sign up first.`);
    process.exitCode = 1;
  } else {
    console.log(`${email} is now an admin. Sign out and in again to see it.`);
  }
} finally {
  await db.$disconnect();
}
