import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// The command needs no database: DATABASE_URL is blank on purpose.
const run = (...args: string[]) => spawnSync(process.execPath, ['--import', 'tsx', 'scripts/schema-doc.ts', ...args], {
  encoding: 'utf8',
  env: { ...process.env, DATABASE_URL: '' },
});

describe('schema document command', () => {
  let directory: string;
  let file: string;
  beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), 'schema-doc-'));
    file = path.join(directory, 'schema.md');
  });
  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  it('writes the document, then accepts it as current', () => {
    expect(run(file).status).toBe(0);
    expect(readFileSync(file, 'utf8')).toMatch(/^# Database schema\n/);
    expect(run('--check', file).status).toBe(0);
  });

  it('fails the check on a stale document, says how to fix it and leaves the file alone', () => {
    run(file);
    appendFileSync(file, 'a column that is gone\n');
    const stale = readFileSync(file, 'utf8');

    const result = run('--check', file);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('is out of date');
    expect(result.stderr).toContain('npm run db:docs');
    expect(readFileSync(file, 'utf8')).toBe(stale);
  });

  it('fails the check when the document is missing, without creating it', () => {
    const result = run('--check', file);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('is out of date');
    expect(existsSync(file)).toBe(false);
  });

  it('keeps the committed docs/schema.md current', () => {
    const result = run('--check');
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });
});
