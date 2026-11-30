# Testing

The project uses [Vitest](https://vitest.dev).

```bash
yarn test         # run once
yarn test:watch   # watch mode
```

Configuration: `vitest.config.mts` (Node environment, `@/` path alias, files matching `tests/**/*.test.ts`).

## Suites

### `tests/markdown.test.ts` – note syntax helpers
Covers every function in `lib/markdown.ts`:

- `extractTags` – start-of-line and inline tags, lowercasing/de-duplication, allowed characters, rejection of headings / `#123` / `c#sharp`, null input, regex state not leaking between calls.
- `extractWikilinks`, `linksTo` – casing, duplicates, empty brackets, exact (non-substring) matching.
- `findBacklinks` – excludes the note itself, case-insensitive, null-safe.
- `buildGraph` – nodes, resolved links, self-links and missing targets dropped.
- `decorateMarkdown` – `wikilink` vs `wikilink-missing` classes, quote escaping, tag wrapping without touching headings.

### `tests/api.test.ts` – API route handlers
Route handlers are imported directly and called with standard `Request` objects. `@/auth`, `@/lib/prisma` and `bcryptjs` are replaced with `vi.mock` so no database or network is needed.

- **Auth guard:** all 12 protected handlers return `401` when signed out.
- **Ownership:** queries and deletes include the session `userId`.
- **Notes:** filters, defaults on create, `404` for missing notes, tag syncing on content change, no tag work on title-only updates.
- **Folders:** name validation, nesting, `404` on unknown id, moving to root.
- **Search / graph / tags:** blank queries short-circuit, result limit, graph shape.
- **Signup / login:** validation, duplicate email (`409`), password hashing, password never returned, username login.

### `tests/vault-export.test.ts` – vault export
- `sanitizeName` – illegal characters, leading/trailing dots, fallback, truncation.
- `buildVaultFiles` – folder tree mirroring, empty folders, case-insensitive de-duplication of notes and sibling folders, orphaned folders/notes, parent cycles, untitled notes.
- `createVaultZip` – the archive unzips to the expected entries with UTF-8 content intact; empty vault.
- `GET /api/export` – `401` when signed out; zip headers, queries scoped to the session user, archive contents.

## Adding tests

1. Put pure logic in `lib/` (no Prisma, no `fetch`) and test it directly.
2. For a new route, import it in `tests/api.test.ts`, add any Prisma methods it uses to `prismaMock`, and add it to the `auth guard` table if it is protected.
3. Keep tests deterministic: no real dates, network or database.
