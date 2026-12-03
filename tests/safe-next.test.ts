import { describe, expect, it } from 'vitest';
import { safeNext } from '../src/lib/safe-next';

describe('safeNext, where sign-in goes afterwards', () => {
  it.each(['/invite/abc', '/w/x'])('accepts the path inside the application %s', path => {
    expect(safeNext(path)).toBe(path);
  });

  it.each([
    '//evil.test',
    '/\\evil.test',
    'https://evil.test',
    'javascript:alert(1)',
    'evil.test',
    // Browsers drop tabs and newlines from a URL, which turns these into //evil.test.
    '/\t/evil.test',
    '/\n/evil.test',
    '',
    undefined,
    null,
  ])('falls back to / for %j', value => {
    expect(safeNext(value)).toBe('/');
  });
});
