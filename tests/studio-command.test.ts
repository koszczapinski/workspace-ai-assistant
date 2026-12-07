import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { assertLocalDatabaseAllowed } from '../src/lib/environment-guard';

const LOCAL = 'postgres://u:secret-pw@localhost:5433/workspace_ai';
const LOCAL_TEST = 'postgres://u:secret-pw@127.0.0.1:5432/workspace_ai_test';
const REMOTE = 'postgres://u:secret-pw@db.example.com:5432/workspace_ai';

// A refusal exits at once; a Studio that started anyway would run into the timeout.
const studio = (appEnv: string, databaseUrl: string) => spawnSync(process.execPath, ['--import', 'tsx', 'scripts/studio.ts'], {
  encoding: 'utf8',
  timeout: 15_000,
  env: { ...process.env, APP_ENV: appEnv, DATABASE_URL: databaseUrl },
});

describe('Drizzle Studio command', () => {
  it.each([
    ['production', LOCAL],
    ['', LOCAL],
    ['staging', LOCAL],
    ['development', REMOTE],
    ['test', 'postgres://u:secret-pw@db.example.com:5432/workspace_ai_test'],
    ['test', LOCAL],
    // postgres.js connects to ?host= rather than to the hostname in the URL.
    ['development', `${LOCAL}?host=db.example.com`],
    // postgres.js ends the host at other characters than the URL standard does.
    ['development', 'postgres://u:secret-pw@localhost#@db.example.com/workspace_ai'],
    ['development', 'postgres://u:secret-pw@localhost#/workspace_ai?host=db.example.com'],
    ['development', ''],
  ])('refuses APP_ENV=%j with DATABASE_URL=%s', (appEnv, databaseUrl) => {
    const result = studio(appEnv, databaseUrl);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Failed to start Drizzle Studio');
    expect(result.stderr).not.toContain('secret-pw');
  });
});

describe('the local database rule', () => {
  it('allows a localhost database in development', async () => {
    await expect(assertLocalDatabaseAllowed({
      appEnv: 'development', databaseUrl: LOCAL, currentDatabase: async () => 'workspace_ai',
    })).resolves.toBeUndefined();
  });

  it('allows an IPv6 loopback database', async () => {
    await expect(assertLocalDatabaseAllowed({
      appEnv: 'development', databaseUrl: 'postgres://u:p@[::1]:5432/workspace_ai', currentDatabase: async () => 'workspace_ai',
    })).resolves.toBeUndefined();
  });

  it('allows the localhost test database in test', async () => {
    await expect(assertLocalDatabaseAllowed({
      appEnv: 'test', databaseUrl: LOCAL_TEST, currentDatabase: async () => 'workspace_ai_test',
    })).resolves.toBeUndefined();
  });
});
