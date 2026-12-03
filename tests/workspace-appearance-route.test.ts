import { describe, expect, it, vi } from 'vitest';
import { createAppearanceHandlers } from '../src/lib/workspace-appearance';
import type { OwnerAccess } from '../src/lib/owner-authorization';
import type { Appearance } from '../src/lib/appearance';

// Fake world: user-owner owns workspace-a, user-other owns workspace-b, user-plain is a Member of workspace-a.
function setup(options: { actor?: string | null; unavailable?: boolean } = {}) {
  const actor = options.actor === undefined ? 'user-owner' : options.actor;
  const authorize = vi.fn(async (workspaceId: string): Promise<OwnerAccess> => {
    if (options.unavailable) return { kind: 'unavailable' };
    if (!actor) return { kind: 'unauthenticated' };
    const owns = (actor === 'user-owner' && workspaceId === 'workspace-a') || (actor === 'user-other' && workspaceId === 'workspace-b');
    return owns ? { kind: 'owner', userId: actor, workspace: { id: workspaceId, name: workspaceId } } : { kind: 'forbidden' };
  });
  const store = { updateAppearance: vi.fn(async (_id: string, appearance: Appearance) => appearance) };
  return { ...createAppearanceHandlers({ authorize, store }), authorize, store };
}

const ctx = (workspaceId: string) => ({ params: Promise.resolve({ workspaceId }) });
const patch = (body: unknown) => new Request('http://x', { method: 'PATCH', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
const valid = { background: 'nebula', font: 'lora', accent: 'violet' };

describe('Workspace Appearance handler', () => {
  it('lets an Owner save and answers 200 with the saved Appearance', async () => {
    const h = setup();
    const res = await h.PATCH(patch(valid), ctx('workspace-a'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(valid);
    expect(h.store.updateAppearance).toHaveBeenCalledWith('workspace-a', valid);
  });

  it('answers 401 anonymous and 503 when authentication is unavailable', async () => {
    const anon = setup({ actor: null });
    expect((await anon.PATCH(patch(valid), ctx('workspace-a'))).status).toBe(401);
    const down = setup({ unavailable: true });
    expect((await down.PATCH(patch(valid), ctx('workspace-a'))).status).toBe(503);
    expect(anon.store.updateAppearance).not.toHaveBeenCalled();
    expect(down.store.updateAppearance).not.toHaveBeenCalled();
  });

  it('answers 403 to a plain Member and a User from another Workspace, without calling the store', async () => {
    for (const [actor, workspace] of [['user-plain', 'workspace-a'], ['user-stranger', 'workspace-a'], ['user-other', 'workspace-a'], ['user-owner', 'workspace-b']] as const) {
      const h = setup({ actor });
      const res = await h.PATCH(patch(valid), ctx(workspace));
      expect(res.status).toBe(403);
      expect(h.store.updateAppearance).not.toHaveBeenCalled();
    }
  });

  it('ignores a submitted workspace or actor', async () => {
    const h = setup();
    await h.PATCH(patch({ ...valid, workspaceId: 'workspace-b', userId: 'user-other' }), ctx('workspace-a'));
    expect(h.store.updateAppearance).toHaveBeenCalledWith('workspace-a', valid);
  });

  it('answers 400 to an unknown preset, a partial update or a malformed body, writing nothing', async () => {
    const h = setup();
    const bodies: unknown[] = [
      {}, null, [], 'text', { background: 'terra' },
      { ...valid, background: 'sunset' }, { ...valid, font: 'comic-sans' }, { ...valid, accent: 'hot-pink' },
      { ...valid, font: 1 }, { ...valid, accent: 'toString' },
    ];
    for (const body of bodies) {
      const res = await h.PATCH(patch(body), ctx('workspace-a'));
      expect(res.status).toBe(400);
      expect(typeof (await res.json()).error).toBe('string');
    }
    const bad = await h.PATCH(new Request('http://x', { method: 'PATCH', body: 'nope' }), ctx('workspace-a'));
    expect(bad.status).toBe(400);
    expect(h.store.updateAppearance).not.toHaveBeenCalled();
  });
});
