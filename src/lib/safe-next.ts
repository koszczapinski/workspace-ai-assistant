/**
 * Where to go after sign-in: `next` only when it is a path inside the application, otherwise `/`.
 * It reads `next` the way browsers do: `\` counts as `/`, and tabs and newlines are dropped.
 */
export function safeNext(next: string | null | undefined): string {
  // One leading slash. Two name another host.
  if (!next || !/^\/(?![/\\])/.test(next.replace(/[\t\n\r]/g, ''))) return '/';
  // Dot segments can resolve to a path starting with `//`, which names another host once written back as a URL.
  return new URL(next, 'http://app.invalid').pathname.startsWith('//') ? '/' : next;
}
