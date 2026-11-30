# REST API reference

All endpoints live under `/api`, accept and return JSON, and (except signup and login) require a signed-in session cookie from Auth.js. Without one they return `401 {"error":"Unauthorized"}`.

Every query is scoped to the signed-in user's id; ids belonging to other users behave as if they do not exist (`404`, or a no-op for deletes).

## Authentication

### `POST /api/signup`
Create an account.

| Body field | Type | Required |
| --- | --- | --- |
| `email` | string | yes |
| `password` | string | yes |
| `name` | string | no – defaults to the part of the email before `@` |

Responses: `201 {id, email, name}` · `400` missing fields · `409` email already in use · `500`.

### `POST /api/auth/login`
Validate credentials without creating a session (helper endpoint). `email` may be a plain username.

Body: `{ email, password }` → `200 {id, name, email}` · `400` · `401` invalid credentials.

### `/api/auth/*` (Auth.js)
Handled by Auth.js: `GET /api/auth/session`, `GET /api/auth/csrf`, `POST /api/auth/callback/credentials`, `POST /api/auth/signout`, etc. The UI signs in with `signIn('credentials', { email, password })`.

## Notes

Note object:

```json
{
  "id": "cuid",
  "title": "My note",
  "content": "markdown…",
  "folderId": "cuid | null",
  "userId": "cuid",
  "createdAt": "ISO date",
  "updatedAt": "ISO date",
  "tags": [{ "noteId": "…", "tagId": "…", "tag": { "id": "…", "name": "work", "userId": "…" } }]
}
```

### `GET /api/notes`
List the user's notes, newest `updatedAt` first.

| Query | Effect |
| --- | --- |
| `folderId` | only notes in that folder |
| `tagId` | only notes carrying that tag |

### `POST /api/notes`
Body `{ title?, content?, folderId? }`. Defaults: `title="Untitled"`, `content=""`, `folderId=null`. Returns `201` + note.

### `GET /api/notes/:id`
Returns the note or `404`.

### `PATCH /api/notes/:id`
Body: any of `{ title, content, folderId }`. `folderId: ""` or `null` moves the note to the root.
When `content` is present, tags are re-extracted (see README “Note syntax”) and the note's tag links are rebuilt. Returns the updated note or `404`.

### `DELETE /api/notes/:id`
Deletes the note (no-op if not owned). Returns `{ success: true }`.

## Folders

Folder object: `{ id, name, parentId, userId, createdAt, updatedAt }`.

### `GET /api/folders`
All of the user's folders (flat list, sorted by name). Build the tree client-side via `parentId`.

### `POST /api/folders`
Body `{ name, parentId? }`. `400` if `name` is missing. Returns `201` + folder.

### `PATCH /api/folders/:id`
Body: any of `{ name, parentId }` (`parentId: null` moves to root). Returns `{ success: true }` or `404`.

### `DELETE /api/folders/:id`
Deletes the folder and, by cascade, its sub-folders. Notes inside get `folderId = null`. Returns `{ success: true }`.

## Tags

### `GET /api/tags`
`[{ id, name, userId, _count: { notes } }]`, sorted by name.

## Search

### `GET /api/search?q=term`
Case-insensitive substring match on title or content. Returns up to 20 `{ id, title, updatedAt }`, most recently updated first. A blank `q` returns `[]`.

## Graph

### `GET /api/graph`
```json
{
  "nodes": [{ "id": "noteId", "name": "Title" }],
  "links": [{ "source": "noteId", "target": "noteId" }]
}
```
One link per `[[wikilink]]` that resolves (case-insensitive title match) to a different note. Unresolved links and self-links are omitted.

## Export

### `GET /api/export`
Downloads the signed-in user's whole vault as a zip (`Content-Type: application/zip`, `Content-Disposition: attachment; filename="obsidianclone-vault-YYYY-MM-DD.zip"`).

Layout: one `<Title>.md` file per note (raw markdown, wikilinks and tags untouched) inside directories that mirror the folder tree; empty folders are kept. Names are made filesystem-safe (`/ \ : * ? " < > |` become `-`, max 120 chars) and duplicates in the same folder get ` (2)`, ` (3)`… suffixes. The archive can be opened directly as an Obsidian vault. Returns `401` when signed out.
