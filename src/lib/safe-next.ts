const ORIGIN = 'http://app.invalid';

/**
 * Where to go after sign-in: `next` only when it is a path inside the application, otherwise `/`.
 * The URL parser decides, because it reads `\` as `/` and drops tabs and newlines the way browsers do.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next?.startsWith('/')) return '/';
  return new URL(next, ORIGIN).origin === ORIGIN ? next : '/';
}
