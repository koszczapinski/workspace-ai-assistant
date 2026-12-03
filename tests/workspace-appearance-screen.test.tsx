// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { authorizeWorkspaceOwner, workspaceSettings, getAppearance, refresh } = vi.hoisted(() => ({
  authorizeWorkspaceOwner: vi.fn(), workspaceSettings: vi.fn(), getAppearance: vi.fn(), refresh: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: vi.fn(), notFound: vi.fn(), useRouter: () => ({ refresh, push: vi.fn() }),
}));
vi.mock('../src/lib/authorization', () => ({ authorizeWorkspaceOwner }));
vi.mock('../src/lib/workspaces', () => ({ workspaceSettings, getAppearance }));
vi.mock('../src/lib/appearance-fonts', () => ({
  fontVariableClass: { system: undefined, inter: 'inter-var', geist: 'geist-var', 'ibm-plex-sans': 'plex-var', lora: 'lora-var' },
}));

import SettingsPage from '../src/app/w/[workspaceId]/settings/page';

afterEach(cleanup);

const params = (workspaceId: string) => ({ params: Promise.resolve({ workspaceId }) });

async function openPage(stored: unknown = { background: 'terra', font: 'system', accent: 'sky' }) {
  authorizeWorkspaceOwner.mockResolvedValue({ kind: 'owner', userId: 'u1', workspace: { id: 'workspace-a', name: 'Northstar Studio' } });
  workspaceSettings.mockResolvedValue({ name: 'Northstar Studio', assistantInstructions: 'Be brief.' });
  getAppearance.mockResolvedValue(stored);
  render(await SettingsPage(params('workspace-a')));
}

const group = (name: string) => within(screen.getByRole('radiogroup', { name }));
const preview = () => screen.getByTestId('appearance-preview');

describe('Appearance section on the Settings page', () => {
  beforeEach(() => {
    authorizeWorkspaceOwner.mockReset(); workspaceSettings.mockReset(); getAppearance.mockReset();
    refresh.mockClear();
    vi.unstubAllGlobals();
  });

  it('is mentioned in the intro and shows the stored Appearance below the settings form', async () => {
    await openPage({ background: 'nebula', font: 'lora', accent: 'violet' });

    expect(getAppearance).toHaveBeenCalledWith('workspace-a');
    expect(screen.getByText(/appearance/i, { selector: 'p' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Appearance' })).toBeVisible();
    expect(group('Background').getByRole('radio', { name: 'Nebula' })).toBeChecked();
    expect(group('Font').getByRole('radio', { name: 'Lora' })).toBeChecked();
    expect(group('Accent').getByRole('radio', { name: 'Violet' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Save settings' }).compareDocumentPosition(screen.getByRole('heading', { name: 'Appearance' })))
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('falls back to the defaults for a stored preset that no longer exists', async () => {
    await openPage({ background: 'gone', font: 'gone', accent: 'gone' });
    expect(group('Background').getByRole('radio', { name: 'Terra' })).toBeChecked();
    expect(group('Font').getByRole('radio', { name: 'System' })).toBeChecked();
    expect(group('Accent').getByRole('radio', { name: 'Sky' })).toBeChecked();
  });

  it('offers every preset of the registry as a labelled radio in its group', async () => {
    await openPage();
    expect(group('Background').getAllByRole('radio').map(r => r.getAttribute('aria-label') ?? r.closest('label')?.textContent))
      .toEqual(expect.arrayContaining(['Terra', 'Aurora', 'Nebula', 'Plain']));
    expect(group('Background').getAllByRole('radio')).toHaveLength(4);
    expect(group('Font').getAllByRole('radio')).toHaveLength(5);
    expect(group('Accent').getAllByRole('radio')).toHaveLength(5);
  });

  it('previews a selection immediately, without saving', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await openPage();

    fireEvent.click(group('Accent').getByRole('radio', { name: 'Emerald' }));
    fireEvent.click(group('Font').getByRole('radio', { name: 'Lora' }));
    fireEvent.click(group('Background').getByRole('radio', { name: 'Aurora' }));

    expect(preview()).toHaveAttribute('data-accent', 'emerald');
    expect(preview()).toHaveAttribute('data-font', 'lora');
    expect(preview()).toHaveAttribute('data-background', 'aurora');
    expect(preview()).toHaveClass('workspace-appearance', 'lora-var');
    expect(preview().style.getPropertyValue('--ws-accent')).toBe('oklch(70% 0.15 160)');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('saves the full Appearance in one PATCH, announces success and refreshes the router', async () => {
    const fetchMock = vi.fn(async () => Response.json({ background: 'plain', font: 'inter', accent: 'rose' }));
    vi.stubGlobal('fetch', fetchMock);
    await openPage();

    fireEvent.click(group('Background').getByRole('radio', { name: 'Plain' }));
    fireEvent.click(group('Font').getByRole('radio', { name: 'Inter' }));
    fireEvent.click(group('Accent').getByRole('radio', { name: 'Rose' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save appearance' }));

    expect(await screen.findByText('Appearance saved.')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Appearance saved.');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/workspaces/workspace-a/appearance');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body as string)).toEqual({ background: 'plain', font: 'inter', accent: 'rose' });
    expect(refresh).toHaveBeenCalled();
  });

  it('announces a server error, keeps the selection and does not refresh', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: 'Forbidden' }, { status: 403 })));
    await openPage();

    fireEvent.click(group('Accent').getByRole('radio', { name: 'Amber' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save appearance' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden');
    expect(group('Accent').getByRole('radio', { name: 'Amber' })).toBeChecked();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('announces a readable error when the request fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    await openPage();
    fireEvent.click(screen.getByRole('button', { name: 'Save appearance' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/try again/i));
  });

  it('resets the selection and the preview to the saved values', async () => {
    await openPage({ background: 'nebula', font: 'lora', accent: 'violet' });

    fireEvent.click(group('Accent').getByRole('radio', { name: 'Rose' }));
    fireEvent.click(group('Font').getByRole('radio', { name: 'Inter' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

    expect(group('Accent').getByRole('radio', { name: 'Violet' })).toBeChecked();
    expect(group('Font').getByRole('radio', { name: 'Lora' })).toBeChecked();
    expect(preview()).toHaveAttribute('data-accent', 'violet');
    expect(preview()).toHaveAttribute('data-font', 'lora');
  });

  it('resets to the newly saved values after a save', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ background: 'terra', font: 'system', accent: 'rose' })));
    await openPage();

    fireEvent.click(group('Accent').getByRole('radio', { name: 'Rose' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save appearance' }));
    await screen.findByText('Appearance saved.');
    fireEvent.click(group('Accent').getByRole('radio', { name: 'Sky' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

    expect(group('Accent').getByRole('radio', { name: 'Rose' })).toBeChecked();
  });

  it('leaves unsaved name and instructions edits untouched when Appearance is saved, and sends only Appearance', async () => {
    const fetchMock = vi.fn(async () => Response.json({ background: 'terra', font: 'system', accent: 'emerald' }));
    vi.stubGlobal('fetch', fetchMock);
    await openPage();

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Typed, not saved' } });
    fireEvent.change(screen.getByLabelText('Assistant instructions'), { target: { value: 'Also unsaved' } });
    fireEvent.click(group('Accent').getByRole('radio', { name: 'Emerald' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save appearance' }));
    await screen.findByText('Appearance saved.');

    expect(screen.getByLabelText('Name')).toHaveValue('Typed, not saved');
    expect(screen.getByLabelText('Assistant instructions')).toHaveValue('Also unsaved');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)).not.toHaveProperty('name');
  });

  it('keeps unsaved name edits when the Appearance is reset', async () => {
    await openPage();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Typed' } });
    fireEvent.click(group('Accent').getByRole('radio', { name: 'Emerald' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByLabelText('Name')).toHaveValue('Typed');
  });
});
