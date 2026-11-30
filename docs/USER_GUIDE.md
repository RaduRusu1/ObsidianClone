# User guide

## Signing in

Open the app and sign in with your email (or username) and password, or click **Sign up** to create an account. Each account has its own private vault.

## The workspace

- **Top bar:** toggle sidebar, search (`Ctrl/Cmd + K`), graph view, light/dark theme, sign out.
- **Sidebar (Explorer):** 📁 new folder, 📄 new note, ⬇ export vault as zip. Hover a folder or note and use the `…` menu to rename or delete it, or (for folders) add a note inside. The **Tags** section lists every tag with its note count.
- **Tabs:** every note you open gets a tab; close it with the ×.
- **View mode:** switch between Split, Editor and Preview on the right of the tab bar.
- **Backlinks:** when other notes link to the current one, they are listed on the right.

## Writing

Notes are markdown (GitHub-flavored, line breaks preserved). Changes save automatically about half a second after you stop typing.

- `[[Other Note]]` links to another note. Click it in the preview to open it; if it does not exist yet (shown dimmed) it is created.
- `#tag` adds a tag. Tags are case-insensitive.
- `Tab` in the editor inserts two spaces.

## Search

Press `Ctrl/Cmd + K`, type, and pick a result. Search matches titles and note text.

## Graph view

Click the network icon. Each dot is a note; lines are wikilinks. Click a dot to open that note.

## Exporting your vault

Click the download icon in the Explorer header. The browser downloads `obsidianclone-vault-<date>.zip` containing every note as a `.md` file in the same folder structure as the sidebar (empty folders included). Unzip it to keep a backup, or open the folder in Obsidian as a vault.

## Installing

In Chrome/Edge use the install icon in the address bar; on iOS Safari use Share → Add to Home Screen.
