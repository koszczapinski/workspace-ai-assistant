/**
 * The domain meaning of every table, shown in docs/schema.md. Terms are the ones in GLOSSARY.md;
 * "Better Auth" marks the tables that library owns. A table without an entry here fails
 * `npm run db:docs`, so a new table cannot land undocumented.
 */
export type TableDomain = { term: string; access: string };

export const BETTER_AUTH = 'Better Auth';

export const SCHEMA_DOMAIN: Record<string, TableDomain> = {
  account: {
    term: BETTER_AUTH,
    access: 'Holds a User\'s sign-in credentials, including the password hash; only the server reads it, and no Member, including an Owner, can.',
  },
  conversations: {
    term: 'Conversation',
    access: 'Belongs to one User in one Workspace and is private to that User; no other Member, including an Owner, can read it.',
  },
  invitations: {
    term: 'Invitation',
    access: 'Belongs to one Workspace; its Owners create and revoke Invitations, and only a hash of the link\'s token is stored.',
  },
  memberships: {
    term: 'Membership',
    access: 'Links one User to one Workspace with a role; it is the only source of access to that Workspace, and the server alone changes it.',
  },
  messages: {
    term: 'Conversation',
    access: 'Stored only as part of one Conversation, so it is private to that Conversation\'s User; no other Member, including an Owner, can read it.',
  },
  session: {
    term: BETTER_AUTH,
    access: 'A User\'s signed-in state, held by the server; it proves who the User is and grants no access to a Workspace.',
  },
  usage_counters: {
    term: 'Usage limit',
    access: 'Counts chat requests per User per minute and per Workspace per UTC day; only the server reads and writes it.',
  },
  user: {
    term: BETTER_AUTH,
    access: 'A person who signs in; a User sees only the Workspaces they have a Membership in, and the server alone writes this record.',
  },
  user_avatar: {
    term: 'Avatar',
    access: 'Belongs to one User; served only to that User and to Owners of a Workspace they have a Membership in, for as long as that Membership lasts.',
  },
  verification: {
    term: BETTER_AUTH,
    access: 'Short-lived tokens that Better Auth checks; only the server reads it.',
  },
  workspaces: {
    term: 'Workspace',
    access: 'The unit of tenant isolation; only its Members can read it, and only its Owners change its settings and Appearance.',
  },
};
