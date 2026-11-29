import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestError } from '@/instrumentation';

describe('instrumentation', () => {
  afterEach(() => vi.restoreAllMocks());

  it('exports an onRequestError that writes to the app logger on stdout', () => {
    const write = vi.spyOn(process.stdout, 'write').mockReturnValue(true);

    onRequestError(Object.assign(new Error('SENTINEL'), { digest: '7' }), { path: '/x', method: 'GET', headers: {} },
      { routerKind: 'App Router', routePath: '/app/page', routeType: 'render', renderSource: 'react-server-components', revalidateReason: undefined });

    const written = write.mock.calls.map(([chunk]) => String(chunk)).join('');
    expect(JSON.parse(written)).toMatchObject({ event: 'request.unhandled_error', routeType: 'render', digest: '7' });
    expect(written).not.toContain('SENTINEL');
  });
});
