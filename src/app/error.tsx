'use client';

import { ErrorPanel } from '@/components/error-panel';

export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel error={error} retry={retry} />;
}
