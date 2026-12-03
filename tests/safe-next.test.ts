import { describe, expect, it } from 'vitest';
import { safeNext } from '../src/lib/safe-next';

describe('safeNext, where sign-in goes afterwards', () => {
  it.each(['/invite/abc', '/w/x'])('accepts the path inside the application %s', path => {
    expect(safeNext(path)).toBe(path);
  });

  it.each([
    '//evil.test',
    '/\\evil.test',
    // Another host even when it is the name the function parses against.
    '//app.invalid/x',
    '/\\app.invalid/x',
    '/\t/app.invalid/x',
    'https://evil.test',
    'javascript:alert(1)',
    'evil.test',
    // Browsers drop tabs and newlines from a URL, which turns these into //evil.test.
    '/\t/evil.test',
    '/\n/evil.test',
    // Dot segments resolve to the path //evil.test, which a router writes back as a protocol-relative URL.
    '/..//evil.test',
    '/.//evil.test',
    '/%2e%2e//evil.test',
    '/a/..//evil.test',
    '/.\\/evil.test',
    '',
    undefined,
    null,
  ])('falls back to / for %j', value => {
    expect(safeNext(value)).toBe('/');
  });
});
