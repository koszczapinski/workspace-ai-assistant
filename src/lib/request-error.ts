import type { Logger, RouteType } from './logger';

/** The part of Next's `onRequestError` context that is safe to log; the request itself (path, headers) never is. */
type RequestErrorContext = { routePath: string; routeType: string }

const ROUTE_TYPES: readonly string[] = ['route', 'render', 'action', 'proxy'] satisfies RouteType[];;

/**
 * Builds the handler behind Next's `onRequestError`. It logs the digest, the route file path (not the
 * URL, which can hold ids and query text), the route type, and the error class, and never reads the
 * error's message or stack, which can carry Conversation content.
 */
export function createRequestErrorHandler(log: Logger) {
  return (error: unknown, _request: unknown, context: RequestErrorContext): void => {
    log.event({
      event: 'request.unhandled_error',
      route: context.routePath,
      routeType: ROUTE_TYPES.includes(context.routeType) ? (context.routeType as RouteType) : undefined,
      digest: digestOf(error),
      error,
    });
  };
}

function digestOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('digest' in error)) return undefined;
  const { digest } = error;
  return typeof digest === 'string' && /^[\w-]{1,64}$/.test(digest) ? digest : undefined;
}
