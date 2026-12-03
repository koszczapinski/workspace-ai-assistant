import { authorizeWorkspaceOwner } from '@/lib/authorization';
import { createAppearanceHandlers } from '@/lib/workspace-appearance';
import { updateAppearance } from '@/lib/workspaces';

export const dynamic = 'force-dynamic';

export const { PATCH } = createAppearanceHandlers({
  authorize: authorizeWorkspaceOwner,
  store: { updateAppearance },
});
