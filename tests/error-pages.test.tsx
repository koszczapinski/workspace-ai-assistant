// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Logger } from '../src/lib/logger';
import { createRequestErrorHandler } from '../src/lib/request-error';
import RouteError from '../src/app/error';
import GlobalError from '../src/app/global-error';

afterEach(cleanup);

// Next forwards a server render error to the boundary with a generic message and a digest.
const serverError = (digest: string) => Object.assign(new Error('Conversation text: my secret plan'), { digest });

describe('route error page', () => {
  it('shows a friendly message and the digest as a reference code', () => {
    render(<RouteError error={serverError('1234567890')} retry={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
    expect(screen.getByText('1234567890')).toBeVisible();
  });

  it('never shows the error message or stack', () => {
    const error = serverError('abc123');
    error.stack = 'Error: Conversation text: my secret plan\n    at secretFunction (/app/src/x.ts:1:1)';
    const { container } = render(<RouteError error={error} retry={vi.fn()} />);
    expect(container.textContent).not.toMatch(/secret|Conversation text|secretFunction/);
  });

  it('shows no reference code when the error has no usable digest', () => {
    const { container } = render(<RouteError error={new Error('boom')} retry={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
    expect(container.textContent).not.toMatch(/Reference code|boom/);
  });

  it('offers a way to retry', () => {
    const retry = vi.fn();
    render(<RouteError error={serverError('abc123')} retry={retry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('shows the same digest that onRequestError logs for that error', () => {
    const event = vi.fn();
    const error = serverError('abc-123_X');
    createRequestErrorHandler({ event } as unknown as Logger)(error, {}, { routePath: '/w/[workspaceId]', routeType: 'render' });
    const logged = event.mock.calls[0][0].digest;
    render(<RouteError error={error} retry={vi.fn()} />);
    expect(screen.getByText(logged)).toBeVisible();
  });
});

describe('global error page', () => {
  it('shows the friendly message, the digest and a retry, and no message text', () => {
    const retry = vi.fn();
    const { container } = render(<GlobalError error={serverError('root-9')} retry={retry} />);
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
    expect(screen.getByText('root-9')).toBeVisible();
    expect(container.textContent).not.toMatch(/secret/);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
