# Database schema

Generated from `src/lib/schema.ts` by `npm run db:docs`. Do not edit it by hand.

```mermaid
erDiagram
  account {
    text id PK
    text user_id FK
    text account_id
    text provider_id
    text access_token
    text refresh_token
    text id_token
    timestamp access_token_expires_at
    timestamp refresh_token_expires_at
    text scope
    text password
    timestamp created_at
    timestamp updated_at
  }
  conversations {
    text id PK
    text workspace_id FK
    text user_id FK
    text title
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  invitations {
    text id PK
    text workspace_id FK
    text created_by FK
    text role
    text token_hash UK
    text status
    timestamp_with_time_zone expires_at
    timestamp_with_time_zone accepted_at
    timestamp_with_time_zone created_at
  }
  memberships {
    text id PK
    text user_id FK
    text workspace_id FK
    text role
    timestamp created_at
  }
  messages {
    text id PK
    text conversation_id FK
    text role
    text content
    boolean stopped
    timestamp_with_time_zone created_at
  }
  session {
    text id PK
    text user_id FK
    text token UK
    timestamp expires_at
    timestamp created_at
    timestamp updated_at
    text ip_address
    text user_agent
  }
  usage_counters {
    text kind PK
    text subject_id PK
    timestamp_with_time_zone window_start PK
    integer count
  }
  user {
    text id PK
    text name
    text email UK
    boolean email_verified
    text image
    timestamp created_at
    timestamp updated_at
  }
  user_avatar {
    text user_id PK, FK
    bytea bytes
    text content_type
    timestamp_with_time_zone updated_at
  }
  verification {
    text id PK
    text identifier
    text value
    timestamp expires_at
    timestamp created_at
    timestamp updated_at
  }
  workspaces {
    text id PK
    text name
    text assistant_instructions
    text background_preset
    text font_preset
    text accent_preset
    timestamp created_at
  }
  user ||--o{ account : "user_id"
  user ||--o{ conversations : "user_id"
  workspaces ||--o{ conversations : "workspace_id"
  user |o--o{ invitations : "created_by"
  workspaces ||--o{ invitations : "workspace_id"
  user ||--o{ memberships : "user_id"
  workspaces ||--o{ memberships : "workspace_id"
  conversations ||--o{ messages : "conversation_id"
  user ||--o{ session : "user_id"
  user ||--o| user_avatar : "user_id"
```

## account

Domain term: **Better Auth**

Holds a User's sign-in credentials, including the password hash; only the server reads it, and no Member, including an Owner, can.

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `text` | no | |
| `user_id` | `text` | no | |
| `account_id` | `text` | no | |
| `provider_id` | `text` | no | |
| `access_token` | `text` | yes | |
| `refresh_token` | `text` | yes | |
| `id_token` | `text` | yes | |
| `access_token_expires_at` | `timestamp` | yes | |
| `refresh_token_expires_at` | `timestamp` | yes | |
| `scope` | `text` | yes | |
| `password` | `text` | yes | |
| `created_at` | `timestamp` | no | `now()` |
| `updated_at` | `timestamp` | no | `now()` |

Primary key: `id`

**Foreign keys**

- `user_id` → `user.id`, on delete cascade

## conversations

Domain term: **Conversation**

Belongs to one User in one Workspace and is private to that User; no other Member, including an Owner, can read it.

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `text` | no | |
| `workspace_id` | `text` | no | |
| `user_id` | `text` | no | |
| `title` | `text` | no | |
| `created_at` | `timestamp with time zone` | no | `now()` |
| `updated_at` | `timestamp with time zone` | no | `now()` |

Primary key: `id`

**Foreign keys**

- `user_id` → `user.id`, on delete cascade
- `workspace_id` → `workspaces.id`, on delete cascade

**Indexes**

- `conversations_workspace_user_updated`: `workspace_id`, `user_id`, `updated_at`

## invitations

Domain term: **Invitation**

Belongs to one Workspace; its Owners create and revoke Invitations, and only a hash of the link's token is stored.

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `text` | no | |
| `workspace_id` | `text` | no | |
| `created_by` | `text` | yes | |
| `role` | `text` | no | `'member'` |
| `token_hash` | `text` | no | |
| `status` | `text` | no | `'pending'` |
| `expires_at` | `timestamp with time zone` | no | |
| `accepted_at` | `timestamp with time zone` | yes | |
| `created_at` | `timestamp with time zone` | no | `now()` |

Primary key: `id`

**Foreign keys**

- `created_by` → `user.id`, on delete cascade
- `workspace_id` → `workspaces.id`, on delete cascade

**Unique constraints**

- `invitations_token_hash_unique`: `token_hash`

**Indexes**

- `invitations_workspace_status`: `workspace_id`, `status`

## memberships

Domain term: **Membership**

Links one User to one Workspace with a role; it is the only source of access to that Workspace, and the server alone changes it.

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `text` | no | |
| `user_id` | `text` | no | |
| `workspace_id` | `text` | no | |
| `role` | `text` | no | `'member'` |
| `created_at` | `timestamp` | no | `now()` |

Primary key: `id`

**Foreign keys**

- `user_id` → `user.id`, on delete cascade
- `workspace_id` → `workspaces.id`, on delete cascade

**Indexes**

- `memberships_user_workspace` (unique): `user_id`, `workspace_id`

## messages

Domain term: **Conversation**

Stored only as part of one Conversation, so it is private to that Conversation's User; no other Member, including an Owner, can read it.

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `text` | no | |
| `conversation_id` | `text` | no | |
| `role` | `text` | no | |
| `content` | `text` | no | |
| `stopped` | `boolean` | no | `false` |
| `created_at` | `timestamp with time zone` | no | `now()` |

Primary key: `id`

**Foreign keys**

- `conversation_id` → `conversations.id`, on delete cascade

**Indexes**

- `messages_conversation_created`: `conversation_id`, `created_at`

**CHECK constraints**

- `messages_role_check`: `"messages"."role" IN ('user','assistant')`
- `messages_stopped_assistant_check`: `NOT "messages"."stopped" OR "messages"."role" = 'assistant'`

## session

Domain term: **Better Auth**

A User's signed-in state, held by the server; it proves who the User is and grants no access to a Workspace.

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `text` | no | |
| `user_id` | `text` | no | |
| `token` | `text` | no | |
| `expires_at` | `timestamp` | no | |
| `created_at` | `timestamp` | no | `now()` |
| `updated_at` | `timestamp` | no | `now()` |
| `ip_address` | `text` | yes | |
| `user_agent` | `text` | yes | |

Primary key: `id`

**Foreign keys**

- `user_id` → `user.id`, on delete cascade

**Unique constraints**

- `session_token_unique`: `token`

## usage_counters

Domain term: **Usage limit**

Counts chat requests per User per minute and per Workspace per UTC day; only the server reads and writes it.

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `kind` | `text` | no | |
| `subject_id` | `text` | no | |
| `window_start` | `timestamp with time zone` | no | |
| `count` | `integer` | no | `0` |

Primary key: `kind`, `subject_id`, `window_start`

## user

Domain term: **Better Auth**

A person who signs in; a User sees only the Workspaces they have a Membership in, and the server alone writes this record.

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `text` | no | |
| `name` | `text` | no | |
| `email` | `text` | no | |
| `email_verified` | `boolean` | no | `false` |
| `image` | `text` | yes | |
| `created_at` | `timestamp` | no | `now()` |
| `updated_at` | `timestamp` | no | `now()` |

Primary key: `id`

**Unique constraints**

- `user_email_unique`: `email`

## user_avatar

Domain term: **Avatar**

Belongs to one User; served only to that User and to Owners of a Workspace they have a Membership in, for as long as that Membership lasts.

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `user_id` | `text` | no | |
| `bytes` | `bytea` | no | |
| `content_type` | `text` | no | `'image/webp'` |
| `updated_at` | `timestamp with time zone` | no | `now()` |

Primary key: `user_id`

**Foreign keys**

- `user_id` → `user.id`, on delete cascade

## verification

Domain term: **Better Auth**

Short-lived tokens that Better Auth checks; only the server reads it.

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `text` | no | |
| `identifier` | `text` | no | |
| `value` | `text` | no | |
| `expires_at` | `timestamp` | no | |
| `created_at` | `timestamp` | no | `now()` |
| `updated_at` | `timestamp` | no | `now()` |

Primary key: `id`

## workspaces

Domain term: **Workspace**

The unit of tenant isolation; only its Members can read it, and only its Owners change its settings and Appearance.

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `text` | no | |
| `name` | `text` | no | |
| `assistant_instructions` | `text` | no | |
| `background_preset` | `text` | no | `'terra'` |
| `font_preset` | `text` | no | `'system'` |
| `accent_preset` | `text` | no | `'sky'` |
| `created_at` | `timestamp` | no | `now()` |

Primary key: `id`
