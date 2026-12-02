import { describe, expect, it, vi } from 'vitest';
import { createJoinInvitationHandler, type JoinResult } from '../src/lib/invitation-join';
import { hashInvitationToken } from '../src/lib/invitations';

const NOW = new Date('2030-01-01T00:00:00.000Z');

function setup(result: JoinResult = { kind: 'joined', workspaceId: 'workspace-a' }, userId: string | null = 'session-user') {
  const joinWithExistingUser = vi.fn(async () => result);
  const handler = createJoinInvitationHandler({
    store: { joinWithExistingUser },
    getSession: async () => (userId ? { user: { id: userId } } : null),
    now: () => NOW,
  });
  return { handler, joinWithExistingUser };
}

const request = (body: string) => new Request('http://localhost:3000/api/invitations/join', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body,
});

describe('join an Invitation with an existing account', () => {
  it('rejects a request without a Session and touches no Invitation', async () => {
    const { handler, joinWithExistingUser } = setup(undefined, null);
    const response = await handler(request(JSON.stringify({ token: 'tok' })));
    expect(response.status).toBe(401);
    expect(joinWithExistingUser).not.toHaveBeenCalled();
  });

  it.each([['not json', 'nope'], ['no token', '{}'], ['empty token', '{"token":""}'], ['non-string token', '{"token":1}'], ['not an object', '"tok"']])(
    'answers 400 for a malformed body (%s)', async (_label, body) => {
      const { handler, joinWithExistingUser } = setup();
      expect((await handler(request(body))).status).toBe(400);
      expect(joinWithExistingUser).not.toHaveBeenCalled();
    });

  it('joins the Session User, ignoring a submitted userId, role or Workspace, and answers 201 with the Workspace', async () => {
    const { handler, joinWithExistingUser } = setup({ kind: 'joined', workspaceId: 'workspace-a' });
    const response = await handler(request(JSON.stringify({ token: 'tok', userId: 'someone-else', role: 'owner', workspaceId: 'workspace-b' })));

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ workspaceId: 'workspace-a' });
    expect(joinWithExistingUser).toHaveBeenCalledWith({ tokenHash: hashInvitationToken('tok'), userId: 'session-user', now: NOW });
  });

  it('answers 409 for a User who is already a Member', async () => {
    const response = await setup({ kind: 'already-member' }).handler(request('{"token":"tok"}'));
    expect(response.status).toBe(409);
  });

  it('answers 404 with the invalid-link message for an unusable Invitation', async () => {
    const response = await setup({ kind: 'invalid-link' }).handler(request('{"token":"tok"}'));
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'This invitation link is not valid. Ask for a new invitation.', code: 'invalid-link' });
  });
});
