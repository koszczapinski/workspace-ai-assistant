import { digestOf } from '@/lib/error-digest';
import { Button } from '@/components/ui/button';

/**
 * The fallback shown when a page breaks. It takes the thrown value only to read its digest: the
 * message and stack can carry Conversation text and are never rendered.
 */
export function ErrorPanel({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = digestOf(error);
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground">
        The page could not be shown. Try again, and if it keeps happening, ask your Deployer for help.
      </p>
      {digest && (
        <p className="text-sm text-muted-foreground">
          Reference code: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">{digest}</code>
        </p>
      )}
      <Button className="mx-auto" onClick={() => retry()}>Try again</Button>
    </main>
  );
}
