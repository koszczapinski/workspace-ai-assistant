import { describe, expect, it } from 'vitest';
import { APIError } from 'better-auth/api';
import { createLogger } from '@/lib/logger';
import { authOptions } from '@/lib/auth';

const SENTINEL = 'SENTINEL-conversation-text';

function setup() {
  const lines: string[] = [];
  const options = authOptions({} as never, createLogger({ write: line => { lines.push(line); } }));
  return { lines, options };
}

describe('Better Auth error logging', () => {
  it('logs a server failure through the app logger with its class and no message', async () => {
    const { lines, options } = setup();
    const failure = new Error(`Failed query: select params: ${SENTINEL}`, { cause: Object.assign(new Error(SENTINEL), { code: '57P01' }) });

    await options.onAPIError.onError(failure);

    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]!)).toMatchObject({ event: 'auth.api_failed', errorClass: 'Error', pgCode: '57P01' });
    expect(lines.join('')).not.toContain(SENTINEL);
  });

  it('does not log an expected client error such as a wrong password', async () => {
    const { lines, options } = setup();

    await options.onAPIError.onError(new APIError('UNAUTHORIZED', { message: `Invalid password for ${SENTINEL}` }));

    expect(lines).toEqual([]);
  });

  it('logs Better Auth\'s own error output as an event without its message or arguments', () => {
    const { lines, options } = setup();

    options.logger.log('error', `column "x" does not exist near ${SENTINEL}`, { sql: SENTINEL });
    options.logger.log('info', `signed in ${SENTINEL}`);

    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]!)).toMatchObject({ event: 'auth.internal_error' });
    expect(lines.join('')).not.toContain(SENTINEL);
  });
});
