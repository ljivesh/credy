// Copies the compiled API and only the files it actually loads into a
// folder, for the Docker image: `node scripts/trace.mjs <output folder>`.
//
// A plain production install is about 1.4 GB, because pnpm also installs
// packages that better-auth merely supports (Next.js, the Prisma CLI...).
// @vercel/nft follows every import starting at dist/main.js and lists the
// files that are reached; Next.js builds its "standalone" output the same
// way. Run `pnpm --filter @credy/api build` first.
import fs from 'node:fs/promises';
import path from 'node:path';
import { nodeFileTrace } from '@vercel/nft';

const output = process.argv[2];
if (!output) throw new Error('Usage: node scripts/trace.mjs <output folder>');

const apiDir = path.resolve(import.meta.dirname, '..');
// Paths are kept relative to the repo root, so the folder layout that the
// workspace packages and node_modules links rely on stays the same.
const repoRoot = path.resolve(apiDir, '../..');

const { fileList, warnings } = await nodeFileTrace(
  [path.join(apiDir, 'dist/main.js')],
  {
    base: repoRoot,
    // The app names `../../.env` as its optional settings file, which nft
    // would follow and copy. Secrets never belong in an image.
    ignore: ['.env', '.env.*'],
  }
);

for (const file of fileList) {
  const from = path.join(repoRoot, file);
  const to = path.join(output, file);
  await fs.mkdir(path.dirname(to), { recursive: true });
  const info = await fs.lstat(from);
  if (info.isSymbolicLink()) {
    // pnpm links packages with relative links; recreate them as they are.
    await fs.symlink(await fs.readlink(from), to);
  } else {
    await fs.copyFile(from, to);
  }
}

console.log(`Copied ${fileList.size} files to ${output}`);
// Imports nft could not follow. Normal for optional packages that are not
// installed; listed so a real miss is visible in the build log.
for (const warning of warnings) console.warn(`  note: ${warning.message}`);
