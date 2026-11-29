'use client';

import { ErrorPanel } from '@/components/error-panel';
import './globals.css';

// Replaces the root layout when it fails, so it brings its own document and styles. The header and
// session are left out on purpose: they are what may have broken.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-dvh bg-background font-sans text-foreground">
        <title>Something went wrong · NORTH | STAR</title>
        <ErrorPanel error={error} retry={retry} />
      </body>
    </html>
  );
}
