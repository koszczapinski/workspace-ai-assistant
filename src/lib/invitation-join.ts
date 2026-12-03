import { z } from 'zod';
import { INVALID_LINK_MESSAGE } from './invitation-acceptance';
import { hashInvitationToken } from './invitations';

export type JoinResult =
  | { kind: 'joined'; workspaceId: string }
  | { kind: 'already-member' }
  | { kind: 'invalid-link' };

export type JoinStore = {
  /**
   * One atomic step for a signed-in User: an existing Membership in the Invitation's Workspace changes nothing;
   * otherwise a pending, unexpired Invitation is consumed and the User gets a Membership with its role.
   */
  joinWithExistingUser: (input: { tokenHash: string; userId: string; now: Date }) => Promise<JoinResult>;
};

type Deps = {
  store: JoinStore;
  getSession: () => Promise<{ user: { id: string } } | null>;
  now?: () => Date;
};

const joinBody = z.object({ token: z.string().min(1).max(200) });

/** The body supplies only the token. The User comes from the Session; the Workspace and role from the stored Invitation. */
export function createJoinInvitationHandler({ store, getSession, now = () => new Date() }: Deps) {
  return async function join(request: Request): Promise<Response> {
    const session = await getSession();
    if (!session) return Response.json({ error: 'Unauthenticated' }, { status: 401 });

    const parsed = joinBody.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: 'Invalid request' }, { status: 400 });

    const result = await store.joinWithExistingUser({ tokenHash: hashInvitationToken(parsed.data.token), userId: session.user.id, now: now() });
    if (result.kind === 'invalid-link') return Response.json({ error: INVALID_LINK_MESSAGE, code: 'invalid-link' }, { status: 404 });
    if (result.kind === 'already-member') return Response.json({ error: 'You are already a member of this Workspace.', code: 'already-member' }, { status: 409 });
    return Response.json({ workspaceId: result.workspaceId }, { status: 201 });
  };
}
