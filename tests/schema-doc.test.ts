import { describe, expect, it } from 'vitest';
import * as schema from '../src/lib/schema';
import { renderSchemaDoc } from '../src/lib/schema-doc';

const doc = renderSchemaDoc(schema);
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

  it('renders the same bytes every time, whatever order the schema module exports its tables in', () => {
    const reversed = Object.fromEntries(Object.entries(schema).reverse());
    expect(renderSchemaDoc(reversed)).toBe(doc);
  });
});
