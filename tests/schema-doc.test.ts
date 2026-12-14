import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { check, index, integer, numeric, pgEnum, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import * as schema from '../src/lib/schema';
import { renderSchemaDoc } from '../src/lib/schema-doc';
import { BETTER_AUTH, SCHEMA_DOMAIN } from '../src/lib/schema-domain';

const doc = renderSchemaDoc(schema, SCHEMA_DOMAIN);
const diagram = doc.split('```mermaid\n')[1]?.split('\n```')[0] ?? '';
const section = (table: string) => doc.split(`\n## ${table}\n`)[1]?.split('\n## ')[0] ?? '';

// A literal list, so a table the generator skips cannot also vanish from the expectation.
const TABLES = [
  'account', 'conversations', 'invitations', 'memberships', 'messages', 'session',
  'usage_counters', 'user', 'user_avatar', 'verification', 'workspaces',
];

describe('schema document', () => {
  it('has one section per table, in name order', () => {
    expect([...doc.matchAll(/^## (.+)$/gm)].map(match => match[1])).toEqual(TABLES);
  });

  it('opens with a Mermaid ER diagram of every table and foreign key', () => {
    expect(diagram.startsWith('erDiagram\n')).toBe(true);
    expect(doc.indexOf('```mermaid')).toBeLessThan(doc.indexOf('\n## '));
    for (const table of TABLES) expect(diagram).toContain(`\n  ${table} {\n`);
    expect([...diagram.matchAll(/^  (\w+ \S+ \w+ : "\w+")$/gm)].map(match => match[1])).toEqual([
      'user ||--o{ account : "user_id"',
      'user ||--o{ conversations : "user_id"',
      'workspaces ||--o{ conversations : "workspace_id"',
      'user |o--o{ invitations : "created_by"',
      'workspaces ||--o{ invitations : "workspace_id"',
      'user ||--o{ memberships : "user_id"',
      'workspaces ||--o{ memberships : "workspace_id"',
      'conversations ||--o{ messages : "conversation_id"',
      'user ||--o{ session : "user_id"',
      'user ||--o| user_avatar : "user_id"',
    ]);
  });

  it('lists columns with SQL type, nullability and default', () => {
    expect(section('workspaces')).toContain('| `background_preset` | `text` | no | `\'terra\'` |');
    expect(section('invitations')).toContain('| `accepted_at` | `timestamp with time zone` | yes | |');
    expect(section('messages')).toContain('| `stopped` | `boolean` | no | `false` |');
    expect(section('session')).toContain('| `created_at` | `timestamp` | no | `now()` |');
  });

  it('lists foreign keys with their on-delete behaviour', () => {
    expect(section('memberships')).toContain('- `workspace_id` → `workspaces.id`, on delete cascade');
  });

  it('lists indexes, unique constraints, CHECK constraints and primary keys', () => {
    expect(section('memberships')).toContain('- `memberships_user_workspace` (unique): `user_id`, `workspace_id`');
    expect(section('conversations')).toContain('- `conversations_workspace_user_updated`: `workspace_id`, `user_id`, `updated_at`');
    expect(section('user')).toContain('- `user_email_unique`: `email`');
    expect(section('messages')).toContain('- `messages_stopped_assistant_check`: `NOT "messages"."stopped" OR "messages"."role" = \'assistant\'`');
    expect(section('usage_counters')).toContain('Primary key: `kind`, `subject_id`, `window_start`');
    expect(section('user_avatar')).toContain('Primary key: `user_id`');
  });

  it('names each table\'s glossary term and who may read it', () => {
    expect(section('workspaces')).toMatch(/Domain term: \*\*Workspace\*\*\n\n.*Members/);
    expect(section('messages')).toContain('Domain term: **Conversation**');
    expect(section('conversations')).toContain('private to that User; no other Member, including an Owner, can read it.');
    expect(section('user_avatar')).toContain('Domain term: **Avatar**');
    for (const table of ['user', 'session', 'account', 'verification']) expect(section(table)).toContain('Domain term: **Better Auth**');
  });

  it('uses only terms that GLOSSARY.md defines', () => {
    const glossary = readFileSync('GLOSSARY.md', 'utf8');
    for (const { term } of Object.values(SCHEMA_DOMAIN)) {
      if (term !== BETTER_AUTH) expect(glossary).toContain(`**${term}**:`);
    }
  });

  it('maps no table that the schema lacks', () => {
    expect(Object.keys(SCHEMA_DOMAIN).sort()).toEqual(TABLES);
  });

  it('refuses a table without a domain mapping, naming it', () => {
    const orphan = pgTable('orphan', { id: text('id').primaryKey() });
    expect(() => renderSchemaDoc({ ...schema, orphan }, SCHEMA_DOMAIN)).toThrow(/table `orphan`/);
  });

  it('renders the same bytes every time, whatever order the schema module exports its tables in', () => {
    const reversed = Object.fromEntries(Object.entries(schema).reverse());
    expect(renderSchemaDoc(reversed, SCHEMA_DOMAIN)).toBe(doc);
  });
});

// Features the app's schema does not use yet: a change to any of them must still change the document.
describe('schema document for features a later change may add', () => {
  const mood = pgEnum('mood', ['calm', 'busy']);
  const parent = pgTable('parent', { id: text('id').primaryKey() });
  const child = pgTable('child', {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    parentId: text('parent_id').notNull().references(() => parent.id, { onUpdate: 'cascade' }),
    mood: mood('mood'),
    price: numeric('price', { precision: 10, scale: 2 }),
    doubled: integer('doubled').generatedAlwaysAs(sql`id * 2`),
    body: text('body'),
  }, t => [
    uniqueIndex('child_parent').on(t.parentId),
    index('child_body_search').using('gin', t.body.op('gin_trgm_ops')),
    index('child_price').on(t.price.desc()),
    check('child_id_limit', sql`${t.id} < ${999}`),
  ]);
  const note = { term: 'Test', access: 'Anyone.' };
  const out = renderSchemaDoc({ parent, child }, { parent: note, child: note });

  it('writes interpolated values into SQL, not placeholders', () => {
    expect(out).toContain('- `child_id_limit`: `"child"."id" < 999`');
  });

  it('shows enum values, identity and generated columns', () => {
    expect(out).toContain('| `mood` | `mood` (`calm`, `busy`) |');
    expect(out).toContain('| `id` | `integer` | no | identity (always) |');
    expect(out).toContain('| `doubled` | `integer` | yes | generated: `id * 2` |');
  });

  it('shows index method, operator class, order and on-update behaviour', () => {
    expect(out).toContain('- `child_body_search`: `body gin_trgm_ops` using gin');
    expect(out).toContain('- `child_price`: `price desc`');
    expect(out).toContain('- `parent_id` → `parent.id`, on delete no action, on update cascade');
  });

  it('keeps Mermaid types free of commas and draws a uniquely indexed foreign key as one-to-one', () => {
    expect(out).toContain('    numeric(10_2) price\n');
    expect(out).toContain('    text parent_id FK, UK\n');
    expect(out).toContain('  parent ||--o| child : "parent_id"');
  });
});
