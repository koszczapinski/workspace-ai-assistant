export const dynamic = 'force-dynamic';
import { hashInvitationToken } from '@/lib/invitations';
import { invitationStore } from '@/lib/invitation-store';
import { currentSession } from '@/lib/session';
import { authorizedWorkspace } from '@/lib/workspaces';
import { AcceptForm } from './accept-form';
import { InvalidLink } from './invite-shell';
import { AlreadyMember, JoinView } from './join-view';

/** Public: reachable without a Session. An invalid token never reveals a Workspace. */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const pending = await invitationStore.findPending(hashInvitationToken(token), new Date()).catch(() => null);
  if (!pending) return <InvalidLink />;
  const session = await currentSession();
  if (session) {
    if (await authorizedWorkspace(session.user.id, pending.workspaceId)) return <AlreadyMember {...pending} />;
    const { name, email } = session.user;
    return <JoinView token={token} {...pending} user={{ name, email }} />;
  }
  return <AcceptForm token={token} workspaceName={pending.workspaceName} />;
}
