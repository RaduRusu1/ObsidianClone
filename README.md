# ObsidianClone

A web-based, multi-user markdown note-taking app inspired by [Obsidian](https://obsidian.md).
Notes live in a hosted database, so your vault is available from any browser.

Live: https://obsidianclone.abacusai.app

## Features

| Feature | Details |
| --- | --- |
| Accounts | Email (or username) + password sign-in; every note, folder and tag is private to its owner. |
| File explorer | Nested folders; create, rename and delete notes and folders from the sidebar. (The API also supports moving notes/folders; there is no drag-and-drop UI yet.) |
| Editor | Markdown editor with **Split**, **Editor-only** and **Preview-only** modes, Tab inserts two spaces, auto-save (500 ms debounce). |
| Tabs | Several notes open at once; close tabs individually. |
| Wikilinks | `[[Note Title]]` links (case-insensitive). Existing targets are purple; missing ones are dimmed and clicking them creates the note. |
| Backlinks | Side panel listing notes that link to the current note. |
| Tags | `#tag` anywhere in a note. Tags are extracted on save and listed in the sidebar with note counts. (`GET /api/notes?tagId=` supports filtering; the sidebar list is not clickable yet.) |
| Search | `Ctrl/Cmd + K` full-text search over titles and content. |
| Graph view | Force-directed graph of notes (nodes) and wikilinks (edges); click a node to open it. |
| Export | One click in the Explorer header downloads the whole vault as a zip of `.md` files that mirrors the folder tree (opens directly in Obsidian). |
| Themes | Dark by default (purple accent), light mode toggle. |
| PWA | Installable from the browser (web manifest + icons). |

## Quick start

Requirements: Node.js 20+, Yarn, a PostgreSQL database.

```bash
yarn install
cp .env.example .env        # then fill in the values
yarn prisma db push         # create tables
yarn prisma db seed         # optional: create the admin account
yarn dev                    # http://localhost:3000
```

### Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string used by Prisma. |
| `AUTH_SECRET` / `NEXTAUTH_SECRET` | yes | Secret used to sign session JWTs (`openssl rand -base64 32`). |
| `NEXTAUTH_URL` | prod | Public URL of the app (set automatically on Abacus AI hosting). |
| `ADMIN_USERNAME` | no | Username of the admin account created by the seed script. |
| `ADMIN_PASSWORD` | no | Password of that admin account. If either is missing, no admin is seeded. |

## Scripts

| Command | What it does |
| --- | --- |
| `yarn dev` | Start the dev server. |
| `yarn build` / `yarn start` | Production build / serve. |
| `yarn test` | Run the unit test suite once (Vitest). |
| `yarn test:watch` | Run tests in watch mode. |
| `yarn lint` | ESLint. |
| `yarn prisma db seed` | Upsert the test and admin accounts (`scripts/seed.ts`). |

## Note syntax

```markdown
# A heading (not a tag)

Link to another note: [[Project Ideas]]
Tags: #work #project-x_2
```

- A **tag** is `#` at the start of a line or after whitespace, followed by a letter and then letters, digits, `_` or `-`. Tags are stored lowercase (`#Work` and `#work` are the same tag). `#123`, `c#sharp` and `# Heading` are not tags.
- A **wikilink** is `[[...]]`. It resolves to the note whose title matches case-insensitively. Self-links are ignored in the graph.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) – project layout, data model, data flow, design decisions.
- [docs/API.md](docs/API.md) – REST API reference.
- [docs/TESTING.md](docs/TESTING.md) – how the tests are organized and how to add more.
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md) – how to use the app.

## Tech stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS + shadcn/ui · Prisma + PostgreSQL · Auth.js v5 (credentials, JWT sessions) · `marked` · `react-force-graph-2d` · Vitest.
