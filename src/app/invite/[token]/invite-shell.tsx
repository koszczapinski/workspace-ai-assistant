/** Layout and messages shared by the views of the Invitation page. */

export const shell = 'mx-auto grid min-h-[calc(100dvh-4rem)] max-w-md items-center px-4 py-10 sm:px-8';
export const card = 'rounded-2xl border border-white/10 bg-card/60 p-6 shadow-2xl shadow-black/40 backdrop-blur-2xl sm:p-8 dark:bg-card/45';
export const errorBox = 'rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive';
export const FAILURE = 'Something went wrong. Try again.';

export function InvalidLink() {
  return (
    <main className={shell}>
      <section className={card} aria-labelledby="invalid-title">
        <h1 id="invalid-title" className="text-2xl font-semibold tracking-tight">This link is not valid</h1>
        <p role="status" className="mt-3 text-sm leading-6 text-muted-foreground">
          This invitation link is not valid. Ask for a new invitation.
        </p>
      </section>
    </main>
  );
}
