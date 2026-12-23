// Run with `pnpm db:seed`. Node runs this TypeScript file directly; the
// import resolves to this package's own compiled output in dist/.
import { createPrismaClient, seedLenders } from '@credy/db';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is not set');

const db = createPrismaClient(databaseUrl);
try {
  await seedLenders(db);
  const lenders = await db.lender.findMany({ orderBy: { name: 'asc' } });
  console.log(
    `Lenders in the database: ${lenders.map((l) => l.name).join(', ')}`
  );
} finally {
  await db.$disconnect();
}
