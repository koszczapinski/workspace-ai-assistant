// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { findPending, push, refresh, currentSession, authorizedWorkspace, signOut } = vi.hoisted(() => ({
  findPending: vi.fn(), push: vi.fn(), refresh: vi.fn(), currentSession: vi.fn(), authorizedWorkspace: vi.fn(), signOut: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock('../src/lib/invitation-store', () => ({ invitationStore: { findPending } }));
vi.mock('../src/lib/session', () => ({ currentSession }));
vi.mock('../src/lib/workspaces', () => ({ authorizedWorkspace }));
vi.mock('better-auth/react', () => ({ createAuthClient: () => ({ signOut }) }));

import InvitePage from '../src/app/invite/[token]/page';

const fetchMock = vi.fn();
beforeEach(() => {
  for (const mock of [fetchMock, push, refresh, findPending, currentSession, authorizedWorkspace, signOut]) mock.mockReset();
  currentSession.mockResolvedValue(null);
  authorizedWorkspace.mockResolvedValue(null);
  signOut.mockResolvedValue({ error: null });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const open = async (token = 'tok') => render(await InvitePage({ params: Promise.resolve({ token }) }));
const fill = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });

describe('invitation page', () => {
  it('shows the Workspace name and the account form for a valid pending Invitation', async () => {
    findPending.mockResolvedValue({ workspaceId: 'workspace-a', workspaceName: 'Northstar Studio' });
    await open();
    expect(screen.getByRole('heading', { name: 'Join Northstar Studio' })).toBeVisible();
    for (const label of ['Name', 'Email', 'Password']) expect(screen.getByLabelText(label)).toBeVisible();
  });

  it('offers a signed-out User with an account to sign in and come back to this Invitation', async () => {
    findPending.mockResolvedValue({ workspaceId: 'workspace-a', workspaceName: 'Northstar Studio' });
    await open('secret');
    expect(screen.getByText(/Already have an account\?/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Sign in to join' })).toHaveAttribute('href', '/login?next=%2Finvite%2Fsecret');
  });

  it('shows the same neutral page, without any Workspace, for an invalid token or a failing lookup', async () => {
    findPending.mockResolvedValueOnce(null);
    const { unmount } = await open();
    expect(screen.getByRole('heading', { name: 'This link is not valid' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Ask for a new invitation.');
    expect(screen.queryByLabelText('Email')).toBeNull();
    const first = screen.getByRole("main").innerHTML;
    unmount();

    findPending.mockRejectedValueOnce(new Error('db down'));
    await open();
    expect(screen.getByRole("main").innerHTML).toBe(first);
  });

  it('submits the details and sends a signed-in new Member to the Workspace', async () => {
    findPending.mockResolvedValue({ workspaceId: 'workspace-a', workspaceName: 'Northstar Studio' });
    fetchMock.mockResolvedValueOnce(json({ workspaceId: 'workspace-a', signedIn: true }, 201));
    await open('secret');
    fill('Name', 'Ada'); fill('Email', 'ada@example.test'); fill('Password', 'long-enough-pw');
    fireEvent.click(screen.getByRole('button', { name: 'Create account and join' }));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/w/workspace-a'));
    expect(fetchMock).toHaveBeenCalledWith('/api/invitations/accept', expect.objectContaining({
      method: 'POST', body: JSON.stringify({ token: 'secret', name: 'Ada', email: 'ada@example.test', password: 'long-enough-pw' }),
    }));
  });

  it('tells a new Member the account exists and they must sign in when automatic sign-in failed', async () => {
    findPending.mockResolvedValue({ workspaceId: 'workspace-a', workspaceName: 'Northstar Studio' });
    fetchMock.mockResolvedValueOnce(json({ workspaceId: 'workspace-a', signedIn: false }, 201));
    await open();
    fill('Name', 'Ada'); fill('Email', 'ada@example.test'); fill('Password', 'long-enough-pw');
    fireEvent.click(screen.getByRole('button', { name: 'Create account and join' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Your account was created. We could not sign you in automatically, so sign in to join Northstar Studio.'));
    expect(screen.getByRole('link', { name: 'Go to sign in' })).toHaveAttribute('href', '/login');
    expect(screen.queryByLabelText('Password')).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it('announces readable field errors next to their inputs', async () => {
    findPending.mockResolvedValue({ workspaceId: 'workspace-a', workspaceName: 'Northstar Studio' });
    fetchMock.mockResolvedValueOnce(json({ error: 'Check the highlighted details.', fields: { password: 'Use at least 8 characters for your password.' } }, 400));
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Create account and join' }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Check the highlighted details.'));
    const password = screen.getByLabelText(/Password/);
    expect(password).toBeInvalid();
    expect(password).toHaveAccessibleDescription('Use at least 8 characters for your password.');
    expect(push).not.toHaveBeenCalled();
  });

  it('announces the generic failure for unusable details', async () => {
    findPending.mockResolvedValue({ workspaceId: 'workspace-a', workspaceName: 'Northstar Studio' });
    fetchMock.mockResolvedValueOnce(json({ error: 'We could not create your account with those details. Check them and try again.' }, 400));
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Create account and join' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('We could not create your account'));
    expect(push).not.toHaveBeenCalled();
  });
});

describe('invitation page, signed in', () => {
  const signedIn = () => {
    findPending.mockResolvedValue({ workspaceId: 'workspace-b', workspaceName: 'Harbor Analytics' });
    currentSession.mockResolvedValue({ user: { id: 'user-a', name: 'Ada Lovelace', email: 'ada@example.test' } });
  };

  it('offers to join as the Session User, with no account form, and changes nothing by opening', async () => {
    signedIn();
    await open();
    expect(screen.getByRole('heading', { name: 'Join Harbor Analytics as Ada Lovelace (ada@example.test)' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Join' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Not you? Sign out' })).toBeVisible();
    for (const label of ['Name', 'Email', 'Password']) expect(screen.queryByLabelText(label)).toBeNull();
    expect(authorizedWorkspace).toHaveBeenCalledWith('user-a', 'workspace-b');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('tells a User who is already a Member, with a link to the Workspace and nothing to press', async () => {
    signedIn();
    authorizedWorkspace.mockResolvedValue({ id: 'workspace-b', name: 'Harbor Analytics', role: 'member' });
    await open();
    expect(screen.getByRole('heading', { name: "You're already a member of Harbor Analytics" })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Open Harbor Analytics' })).toHaveAttribute('href', '/w/workspace-b');
    expect(screen.queryByRole('button', { name: 'Join' })).toBeNull();
  });

  it('joins on Join, sending only the token, and opens the Workspace', async () => {
    signedIn();
    fetchMock.mockResolvedValueOnce(json({ workspaceId: 'workspace-b' }, 201));
    await open('secret');
    fireEvent.click(screen.getByRole('button', { name: 'Join' }));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/w/workspace-b'));
    expect(fetchMock).toHaveBeenCalledWith('/api/invitations/join', expect.objectContaining({ method: 'POST', body: JSON.stringify({ token: 'secret' }) }));
    expect(screen.getByRole('button', { name: 'Joining…' })).toBeDisabled();
  });

  it('shows the already-a-member view when Join answers 409', async () => {
    signedIn();
    fetchMock.mockResolvedValueOnce(json({ code: 'already-member' }, 409));
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Join' }));

    await waitFor(() => expect(screen.getByRole('heading', { name: "You're already a member of Harbor Analytics" })).toBeVisible());
    expect(screen.getByRole('link', { name: 'Open Harbor Analytics' })).toHaveAttribute('href', '/w/workspace-b');
    expect(push).not.toHaveBeenCalled();
  });

  it('shows the invalid-link view when Join answers 404', async () => {
    signedIn();
    fetchMock.mockResolvedValueOnce(json({ code: 'invalid-link' }, 404));
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Join' }));

    await waitFor(() => expect(screen.getByRole('heading', { name: 'This link is not valid' })).toBeVisible());
    expect(screen.queryByText(/Harbor Analytics/)).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it('shows the neutral invalid-link page for an unusable token even when signed in', async () => {
    signedIn();
    findPending.mockResolvedValue(null);
    await open();
    expect(screen.getByRole('heading', { name: 'This link is not valid' })).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(/Ada|Harbor/)).toBeNull();
  });

  it.each([
    ['a server failure', () => fetchMock.mockResolvedValueOnce(new Response('boom', { status: 500 }))],
    ['a network failure', () => fetchMock.mockRejectedValueOnce(new Error('offline'))],
  ])('announces %s and lets the User try Join again', async (_label, fail) => {
    signedIn();
    fail();
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Join' }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong. Try again.'));
    expect(screen.getByRole('button', { name: 'Join' })).toBeEnabled();
    expect(push).not.toHaveBeenCalled();
  });

  it('re-renders the link when the Session ended before Join', async () => {
    signedIn();
    fetchMock.mockResolvedValueOnce(json({ error: 'Unauthenticated' }, 401));
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Join' }));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(push).not.toHaveBeenCalled();
  });

  it('signs out on "Not you? Sign out" and renders the same link again, which now shows the account form', async () => {
    signedIn();
    await open('secret');
    fireEvent.click(screen.getByRole('button', { name: 'Not you? Sign out' }));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(signOut).toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();

    cleanup();
    currentSession.mockResolvedValue(null);
    await open('secret');
    expect(screen.getByRole('button', { name: 'Create account and join' })).toBeVisible();
  });

  it('announces a failed sign-out instead of pretending the User is signed out', async () => {
    signedIn();
    signOut.mockResolvedValue({ error: { status: 500 } });
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Not you? Sign out' }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong. Try again.'));
    expect(refresh).not.toHaveBeenCalled();
  });
});
