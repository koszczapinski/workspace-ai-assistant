// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { push, refresh, signIn } = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), signIn: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock('better-auth/react', () => ({ createAuthClient: () => ({ signIn: { email: signIn } }) }));

import Login from '../src/app/login/page';

beforeEach(() => {
  for (const mock of [push, refresh, signIn]) mock.mockReset();
  signIn.mockResolvedValue({ error: null });
});
afterEach(() => { cleanup(); window.history.replaceState(null, '', '/'); });

const signInAt = (url: string) => {
  window.history.replaceState(null, '', url);
  render(<Login />);
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@example.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'long-enough-pw' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
};

describe('sign-in page', () => {
  it.each([
    ['returns to a path inside the application', '/login?next=%2Finvite%2Fabc', '/invite/abc'],
    ['goes home without next', '/login', '/'],
    ['goes home for a next that leaves the application', '/login?next=%2F%2Fevil.test', '/'],
  ])('%s after sign-in', async (_label, url, destination) => {
    signInAt(url);
    await waitFor(() => expect(push).toHaveBeenCalledWith(destination));
  });

  it('stays and announces a failed sign-in', async () => {
    signIn.mockResolvedValue({ error: { status: 401 } });
    signInAt('/login?next=%2Finvite%2Fabc');
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Sign-in failed.'));
    expect(push).not.toHaveBeenCalled();
  });
});
