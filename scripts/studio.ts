import { loadEnvConfig } from '@next/env';
import { spawn } from 'node:child_process';
import path from 'node:path';
import postgres from 'postgres';
import { assertLocalDatabaseAllowed } from '../src/lib/environment-guard';

loadEnvConfig(process.cwd());

/** Starts Drizzle Studio, listening on loopback only, after the environment guard allows the database. */
async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('Set DATABASE_URL before starting Drizzle Studio');

  await assertLocalDatabaseAllowed({
    appEnv: process.env.APP_ENV,
    databaseUrl,
    currentDatabase: async () => {
      const sql = postgres(databaseUrl, { max: 1 });
      try {
        const [{ name }] = await sql<{ name: string }[]>`SELECT current_database() AS name`;
        return name;
      } finally {
        await sql.end();
      }
    },
  });

  // drizzle-kit listens on 0.0.0.0 by default, which would offer the database to the whole network.
  const binary = path.join(process.cwd(), 'node_modules/drizzle-kit/bin.cjs');
  const child = spawn(process.execPath, [binary, 'studio', '--host', '127.0.0.1'], { stdio: 'inherit' });
  child.on('exit', code => { process.exitCode = code ?? 1; });
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error(`Failed to start Drizzle Studio: ${message}`);
  process.exitCode = 1;
});
