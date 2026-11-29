/**
 * The digest of an error forwarded by Next, or undefined when there is none or it has an unexpected
 * shape. The server log (`request.unhandled_error`) and the error pages both go through this, so the
 * code a User sees is exactly the code the Deployer searches for.
 */
export function digestOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('digest' in error)) return undefined;
  const { digest } = error;
  return typeof digest === 'string' && /^[\w-]{1,64}$/.test(digest) ? digest : undefined;
}
