'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createAuthClient } from 'better-auth/react';
import { Button, buttonVariants } from '@/components/ui/button';
import { card, InvalidLink, shell } from './accept-form';

const client = createAuthClient();

const FAILURE = 'Something went wrong. Try again.';

type Workspace = { workspaceId: string; workspaceName: string };

export function AlreadyMember({ workspaceId, workspaceName }: Workspace) {
  return (
    <main className={shell}>
      <section className={card} aria-labelledby="member-title">
        <h1 id="member-title" className="break-words text-2xl font-semibold tracking-tight">
          You&apos;re already a member of <strong>{workspaceName}</strong>
        </h1>
        <Link href={`/w/${workspaceId}`} className={buttonVariants({ className: 'mt-6 h-11 w-full rounded-full' })}>Open {workspaceName}</Link>
      </section>
    </main>
  );
}

type Props = Workspace & { token: string; user: { name: string; email: string } };

export function JoinView({ token, workspaceId, workspaceName, user }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [outcome, setOutcome] = useState<'already-member' | 'invalid-link'>();

  async function join() {
    setPending(true);
    setError('');
    try {
      const response = await fetch('/api/invitations/join', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      if (response.status === 201) {
        const body = await response.json();
        router.push(`/w/${body.workspaceId}`);
        router.refresh();
        return; // stays pending until the Workspace replaces this page
      }
      if (response.status === 409) return setOutcome('already-member');
      if (response.status === 404) return setOutcome('invalid-link');
      // The Session ended meanwhile: render the link again as a signed-out visitor sees it.
      if (response.status === 401) router.refresh();
      else setError(FAILURE);
    } catch {
      setError(FAILURE);
    }
    setPending(false);
  }

  async function signOut() {
    setPending(true);
    setError('');
    try {
      const result = await client.signOut();
      if (!result.error) return router.refresh(); // same link, now rendered without a Session
    } catch {
      // Reported below, like a refused sign-out.
    }
    setError(FAILURE);
    setPending(false);
  }

  if (outcome === 'invalid-link') return <InvalidLink />;
  if (outcome === 'already-member') return <AlreadyMember workspaceId={workspaceId} workspaceName={workspaceName} />;

  return (
    <main className={shell}>
      <section className={card} aria-labelledby="join-title">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">You are invited</p>
        <h1 id="join-title" className="mt-2 break-words text-2xl font-semibold tracking-tight">
          Join <strong>{workspaceName}</strong> as <strong>{user.name}</strong> ({user.email})
        </h1>
        <hr className="gradient-divider my-6" />
        <div role="alert">
          {error && <p className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        </div>
        <Button type="button" onClick={join} disabled={pending} className="h-11 w-full rounded-full">
          {pending ? 'Joining…' : 'Join'}
        </Button>
        <button type="button" onClick={signOut} disabled={pending} className="mt-4 w-full text-sm text-muted-foreground underline underline-offset-4">Not you? Sign out</button>
      </section>
    </main>
  );
}
