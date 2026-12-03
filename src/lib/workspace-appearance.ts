import { z } from 'zod';
import { accentIds, backgroundIds, fontIds, type Appearance } from './appearance';
import { ownerDenied, type OwnerAccess } from './owner-authorization';

type AppearanceDeps = {
  /** Owner-only authorization for one Workspace; derives identity and role from the Session and stored Membership. */
  authorize: (workspaceId: string) => Promise<OwnerAccess>;
  store: { updateAppearance: (workspaceId: string, appearance: Appearance) => Promise<Appearance> };
};

type Context = { params: Promise<{ workspaceId: string }> };

/** The full Appearance; partial updates are not supported. The enums come from the registry, the single source of presets. */
const appearanceSchema = z.object({
  background: z.enum(backgroundIds, 'Unknown background.'),
  font: z.enum(fontIds, 'Unknown font.'),
  accent: z.enum(accentIds, 'Unknown accent.'),
});

/**
 * Owner-only Workspace Appearance (ADR-0003). The Workspace comes from the address and is confirmed
 * by the Owner check on every request; nothing in the body can name another Workspace or an acting User.
 */
export function createAppearanceHandlers({ authorize, store }: AppearanceDeps) {
  return {
    async PATCH(request: Request, { params }: Context): Promise<Response> {
      const { workspaceId } = await params;
      const access = await authorize(workspaceId);
      if (access.kind !== 'owner') return ownerDenied(access);

      let raw: unknown;
      try { raw = await request.json(); } catch { return Response.json({ error: 'Malformed JSON' }, { status: 400 }); }
      const parsed = appearanceSchema.safeParse(raw);
      if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? 'Invalid appearance.' }, { status: 400 });

      return Response.json(await store.updateAppearance(access.workspace.id, parsed.data));
    },
  };
}
