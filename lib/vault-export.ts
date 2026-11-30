import { strToU8, zipSync, type Zippable } from 'fflate'

/**
 * Vault export: turns a user's folders and notes into a zip archive that mirrors
 * the sidebar tree. Each note becomes `<Folder>/<Sub folder>/<Title>.md`, empty
 * folders are kept as directories, and the archive opens directly as an Obsidian vault.
 */

export interface ExportFolder { id: string; name: string; parentId: string | null }
export interface ExportNote { title: string; content: string; folderId: string | null; updatedAt?: Date | string }

export interface VaultFiles {
  /** Relative file path → markdown content. */
  files: Record<string, string>
  /** Relative directory paths (including empty ones), without trailing slash. */
  directories: string[]
}

const MAX_NAME = 120

/** Make a single path segment safe on Windows, macOS and Linux. */
export function sanitizeName(name: string, fallback = 'Untitled'): string {
  const cleaned = (name ?? '')
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .replace(/[. ]+$/, '')
    .slice(0, MAX_NAME)
    .trim()
  return cleaned || fallback
}

/** Return `name` or `name (2)`, `name (3)`… so it does not collide (case-insensitively) with `taken`. */
function uniqueName(base: string, ext: string, taken: Set<string>): string {
  let candidate = `${base}${ext}`
  for (let i = 2; taken.has(candidate.toLowerCase()); i++) candidate = `${base} (${i})${ext}`
  taken.add(candidate.toLowerCase())
  return candidate
}

/** Build the path layout of the archive. Pure function — no I/O. */
export function buildVaultFiles(folders: ExportFolder[], notes: ExportNote[]): VaultFiles {
  const byId = new Map(folders.map(f => [f.id, f]))
  const takenIn = new Map<string, Set<string>>() // directory path → names used inside it
  const taken = (dir: string) => {
    let set = takenIn.get(dir)
    if (!set) takenIn.set(dir, (set = new Set()))
    return set
  }
  const folderPath = new Map<string, string>()

  // Resolve each folder's path; orphans (missing parent) and cycles fall back to the root.
  const resolve = (id: string, seen: Set<string> = new Set()): string => {
    const cached = folderPath.get(id)
    if (cached !== undefined) return cached
    const folder = byId.get(id)
    if (!folder) return ''
    seen.add(id)
    const parent = folder.parentId && byId.has(folder.parentId) && !seen.has(folder.parentId)
      ? resolve(folder.parentId, seen)
      : ''
    const name = uniqueName(sanitizeName(folder.name, 'Untitled folder'), '', taken(parent))
    const path = parent ? `${parent}/${name}` : name
    folderPath.set(id, path)
    return path
  }

  const sortedFolders = [...folders].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
  for (const f of sortedFolders) resolve(f.id)

  const files: Record<string, string> = {}
  for (const note of notes) {
    const dir = note.folderId ? folderPath.get(note.folderId) ?? '' : ''
    const name = uniqueName(sanitizeName(note.title), '.md', taken(dir))
    files[dir ? `${dir}/${name}` : name] = note.content ?? ''
  }

  return { files, directories: [...folderPath.values()].sort() }
}

/** Zip the vault layout. Returns the archive bytes. */
export function createVaultZip(folders: ExportFolder[], notes: ExportNote[]): Uint8Array {
  const { files, directories } = buildVaultFiles(folders, notes)
  const entries: Zippable = {}
  for (const dir of directories) entries[dir] = {} // fflate appends the trailing '/' for directory entries
  for (const [path, content] of Object.entries(files)) entries[path] = strToU8(content)
  return zipSync(entries, { level: 6 })
}

/** File name for the download, e.g. `obsidianclone-vault-2026-11-29.zip`. */
export function exportFileName(date: Date = new Date()): string {
  return `obsidianclone-vault-${date.toISOString().slice(0, 10)}.zip`
}
