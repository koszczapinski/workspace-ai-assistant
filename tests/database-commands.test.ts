import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// .invalid never resolves, so a command that got past the guard would still reach no server.
const DRIVER_REMOTE_URLS = [
  'postgres://u:secret-pw@localhost/x?host=db.invalid',
  'postgres://u:secret-pw@localhost#@db.invalid/x',
];

const COMMANDS = [
  ['db:seed', 'scripts/seed.ts', []],
  ['db:migrate', 'scripts/migrate.ts', []],
  ['bootstrap', 'scripts/bootstrap.ts', ['--workspace', 'Acme']],
] as const;

describe.each(COMMANDS)('%s in development', (_name, script, args) => {
  it.each(DRIVER_REMOTE_URLS)('refuses DATABASE_URL=%s before connecting', databaseUrl => {
    const result = spawnSync(process.execPath, ['--import', 'tsx', script, ...args], {
      encoding: 'utf8',
      timeout: 15_000,
      env: {
        ...process.env,
        APP_ENV: 'development',
        DATABASE_URL: databaseUrl,
        BETTER_AUTH_URL: 'http://localhost:3000',
        DEMO_USER_A_EMAIL: 'a@example.test',
        DEMO_USER_A_PASSWORD: 'demo-password-a',
        DEMO_USER_B_EMAIL: 'b@example.test',
        DEMO_USER_B_PASSWORD: 'demo-password-b',
      },
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Refusing to touch the database');
    expect(result.stderr).not.toContain('secret-pw');
  });
});
