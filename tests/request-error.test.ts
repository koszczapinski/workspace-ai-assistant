import { describe, expect, it } from 'vitest';
import { createLogger } from '@/lib/logger';
import { createRequestErrorHandler } from '@/lib/request-error';

const SENTINEL = 'SENTINEL-conversation-text';

function setup() {
  const lines: string[] = [];
  const handle = createRequestErrorHandler(createLogger({ write: line => { lines.push(line); } }));
  return { lines, handle };
}

const request = { path: '/api/chat?q=x', method: 'POST', headers: {} };
const context = (routeType: 'route' | 'render' | 'action') => ({
  routerKind: 'App Router' as const, routePath: '/api/chat', routeType, renderSource: undefined, revalidateReason: undefined, renderType: undefined,
});

describe('onRequestError', () => {
  it('logs one line with the digest, route path, route type and error class of a route handler error', () => {
    const { lines, handle } = setup();
    const error = Object.assign(new TypeError('boom'), { digest: 'd123' });

    handle(error, request, context('route'));

    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]!)).toMatchObject({
      event: 'request.unhandled_error', route: '/api/chat', routeType: 'route', digest: 'd123', errorClass: 'TypeError',
    });
  });

  it.each(['route', 'render', 'action'] as const)('keeps content out of the line for a %s error', routeType => {
    const { lines, handle } = setup();
    const error = Object.assign(new Error(`Failed query: insert params: ${SENTINEL}`, { cause: new Error(SENTINEL) }), { digest: '42' });
    error.stack = `Error: ${SENTINEL}\n    at ${SENTINEL}`;
    const leaky = { path: `/c/${SENTINEL}?q=${SENTINEL}`, method: 'POST', headers: { cookie: SENTINEL } };

    handle(error, leaky, context(routeType));

    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]!)).toMatchObject({ routeType, digest: '42' });
    expect(lines.join('')).not.toContain(SENTINEL);
  });

  it('logs an error that is not an Error, or has no digest, without failing', () => {
    const { lines, handle } = setup();

    handle(SENTINEL, request, context('render'));

    const entry = JSON.parse(lines[0]!);
    expect(entry).toMatchObject({ errorClass: 'string' });
    expect(entry).not.toHaveProperty('digest');
    expect(lines.join('')).not.toContain(SENTINEL);
  });

  it('drops a route type outside the known set', () => {
    const { lines, handle } = setup();

    handle(new Error('x'), request, { routePath: '/api/chat', routeType: SENTINEL });

    expect(JSON.parse(lines[0]!)).not.toHaveProperty('routeType');
    expect(lines.join('')).not.toContain(SENTINEL);
  });
});
