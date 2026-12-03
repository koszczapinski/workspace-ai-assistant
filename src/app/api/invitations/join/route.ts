import { createJoinInvitationHandler } from '@/lib/invitation-join';
import { invitationStore } from '@/lib/invitation-store';
import { currentSession } from '@/lib/session';

export const POST = createJoinInvitationHandler({ store: invitationStore, getSession: currentSession });
