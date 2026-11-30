# Architecture

## Directory layout

```
nextjs_space/
├── app/
│   ├── page.tsx                 # "/" – redirects to /vault or /login
│   ├── layout.tsx               # Root layout, theme + session providers, PWA metadata
│   ├── login/, signup/          # Auth pages (server page + client form component)
│   ├── vault/
│   │   ├── page.tsx             # Server component: checks session, renders <VaultApp>
│   │   └── _components/
│   │       ├── vault-app.tsx    # Top-level client state: notes, folders, tabs, modals
│   │       ├── sidebar.tsx      # Folder/note tree, tag list, create/rename/delete
│   │       ├── tab-bar.tsx      # Open-note tabs + view-mode switcher
│   │       ├── editor-pane.tsx  # Title input, textarea editor, markdown preview
│   │       ├── backlinks-panel.tsx
│   │       ├── search-modal.tsx # Ctrl/Cmd+K search
│   │       └── graph-modal.tsx  # react-force-graph-2d (dynamic import, ssr:false)
│   ├── api/                     # REST route handlers (see docs/API.md)
│   ├── manifest.ts, robots.ts, sitemap.ts
├── auth.ts                      # Auth.js config (credentials provider, JWT callbacks)
├── lib/
│   ├── markdown.ts              # Pure note-syntax helpers (tags, wikilinks, graph, backlinks)
│   ├── vault-export.ts          # Vault → zip layout (safe names, de-duplication) via fflate
│   ├── prisma.ts                # Singleton Prisma client
│   └── utils.ts                 # cn() class helper
├── prisma/schema.prisma         # Data model
├── scripts/seed.ts              # Test + admin account seeding
├── tests/                       # Vitest unit tests
└── docs/                        # This documentation
```

## Data model

```
User 1─* Folder (self-relation parentId → nested tree, cascade delete)
User 1─* Note   (optional folderId; folder delete sets folderId = NULL)
User 1─* Tag    (unique [name, userId])
Note *─* Tag    via NoteTag (composite PK [noteId, tagId])
User 1─* Account / Session (Auth.js adapter tables)
```

| Model | Key fields | Notes |
| --- | --- | --- |
| `User` | `email` (unique; may be a plain username such as an admin login), `password` (bcrypt), `role` (`user` \| `admin`, default `user`) | |
| `Folder` | `name`, `parentId?`, `userId` | Deleting a folder deletes its sub-folders; notes inside move to the root. |
| `Note` | `title`, `content` (text), `folderId?`, `userId` | Indexed on `[userId, title]` for wikilink resolution. |
| `Tag` | `name` (lowercase), `userId` | Created on demand by note saves. |
| `NoteTag` | `noteId`, `tagId` | Rebuilt from content on every content save. |

## Request flow

1. **Auth** – `auth.ts` configures Auth.js with a credentials provider. `authorize` looks the user up by the `email` field (which also accepts usernames) and verifies the bcrypt hash. Sessions are JWTs; the user id is copied into `token.id` and then `session.user.id`.
2. **Page guard** – `app/vault/page.tsx` calls `auth()` server-side and redirects to `/login` when there is no session.
3. **API guard** – every route in `app/api/*` (except signup/login) calls `auth()` and returns `401` if signed out. All queries filter by `userId` from the session, never from the request, so users cannot read or modify each other's data.
4. **Client state** – `VaultApp` loads `/api/folders` and `/api/notes` once, then keeps them in React state. Edits are applied optimistically and persisted with a debounced (500 ms) `PATCH /api/notes/:id`.
5. **Tags** – on `PATCH` with `content`, the server runs `extractTags()` and rebuilds the note's `NoteTag` rows (upserting `Tag`s).
6. **Links** – wikilinks are not stored; they are derived from content each time:
   - preview rendering: `decorateMarkdown()` → `marked`
   - backlinks: `findBacklinks()` on the client over loaded notes
   - graph: `buildGraph()` in `GET /api/graph`

## Design decisions

- **Derived links instead of a links table.** Keeps writes simple and always consistent with content; acceptable for personal-vault sizes. A `Link` table would be the next step for very large vaults.
- **Pure helper module (`lib/markdown.ts`).** The same parsing rules are used by API routes and UI components, and are unit-tested in isolation.
- **Textarea editor.** Lightweight and dependency-free; CodeMirror could replace it for syntax highlighting.
- **Auto-save with debounce** rather than an explicit save button, matching Obsidian's behavior.
- **Graph library loaded client-side only** (`next/dynamic`, `ssr: false`) because it needs `canvas`/`window`.

## Security notes

- Passwords are hashed with bcrypt (cost 12); API responses never include the hash.
- Preview HTML is produced by `marked` from the user's own content and rendered only for that user.
- Secrets (`DATABASE_URL`, `AUTH_SECRET`, admin credentials) come from environment variables; `.env` is not committed.
