import { describe, it, expect, vi, beforeEach } from 'vitest'
import { unzipSync, strFromU8 } from 'fflate'
import { buildVaultFiles, createVaultZip, exportFileName, sanitizeName } from '@/lib/vault-export'

describe('sanitizeName', () => {
  it('replaces characters that are illegal in file names', () => {
    expect(sanitizeName('a/b\\c:d*e?f"g<h>i|j')).toBe('a-b-c-d-e-f-g-h-i-j')
  })
  it('strips leading dots and trailing dots/spaces', () => {
    expect(sanitizeName('..hidden. ')).toBe('hidden')
  })
  it('falls back when nothing is left', () => {
    expect(sanitizeName('   ')).toBe('Untitled')
    expect(sanitizeName('...', 'X')).toBe('X')
  })
  it('truncates very long names', () => {
    expect(sanitizeName('a'.repeat(500)).length).toBe(120)
  })
})

describe('buildVaultFiles', () => {
  const folders = [
    { id: 'f1', name: 'Projects', parentId: null },
    { id: 'f2', name: 'Ideas', parentId: 'f1' },
    { id: 'f3', name: 'Empty', parentId: null },
  ]

  it('mirrors the folder tree and writes .md files', () => {
    const { files, directories } = buildVaultFiles(folders, [
      { title: 'Root note', content: 'r', folderId: null },
      { title: 'Plan', content: 'p', folderId: 'f1' },
      { title: 'Spark', content: 's', folderId: 'f2' },
    ])
    expect(files).toEqual({
      'Root note.md': 'r',
      'Projects/Plan.md': 'p',
      'Projects/Ideas/Spark.md': 's',
    })
    expect(directories).toEqual(['Empty', 'Projects', 'Projects/Ideas'])
  })

  it('de-duplicates note titles case-insensitively within a folder', () => {
    const { files } = buildVaultFiles([], [
      { title: 'Note', content: '1', folderId: null },
      { title: 'note', content: '2', folderId: null },
      { title: 'Note', content: '3', folderId: null },
    ])
    expect(Object.keys(files)).toEqual(['Note.md', 'note (2).md', 'Note (3).md'])
  })

  it('de-duplicates sibling folders with the same name', () => {
    const { directories } = buildVaultFiles(
      [{ id: 'a', name: 'Same', parentId: null }, { id: 'b', name: 'Same', parentId: null }],
      [],
    )
    expect(directories).toEqual(['Same', 'Same (2)'])
  })

  it('puts notes of unknown folders and orphaned folders at the root', () => {
    const { files, directories } = buildVaultFiles(
      [{ id: 'o', name: 'Orphan', parentId: 'missing' }],
      [{ title: 'Lost', content: '', folderId: 'gone' }],
    )
    expect(directories).toEqual(['Orphan'])
    expect(files).toEqual({ 'Lost.md': '' })
  })

  it('survives a parent cycle', () => {
    const { directories } = buildVaultFiles(
      [{ id: 'x', name: 'X', parentId: 'y' }, { id: 'y', name: 'Y', parentId: 'x' }],
      [],
    )
    expect(directories).toHaveLength(2)
  })

  it('names untitled notes "Untitled"', () => {
    expect(Object.keys(buildVaultFiles([], [{ title: '', content: '', folderId: null }]).files)).toEqual(['Untitled.md'])
  })
})

describe('createVaultZip', () => {
  it('produces a valid zip with folders, files and UTF-8 content', () => {
    const zip = createVaultZip(
      [{ id: 'f', name: 'Folder', parentId: null }, { id: 'e', name: 'Empty', parentId: null }],
      [{ title: 'Café', content: '# Héllo [[Link]] #tag', folderId: 'f' }],
    )
    const entries = unzipSync(zip)
    expect(Object.keys(entries).sort()).toEqual(['Empty/', 'Folder/', 'Folder/Café.md'])
    expect(strFromU8(entries['Folder/Café.md'])).toBe('# Héllo [[Link]] #tag')
  })

  it('works for an empty vault', () => {
    expect(Object.keys(unzipSync(createVaultZip([], [])))).toEqual([])
  })
})

describe('exportFileName', () => {
  it('includes the date', () => {
    expect(exportFileName(new Date('2026-11-29T10:00:00Z'))).toBe('obsidianclone-vault-2026-11-29.zip')
  })
})

// ---- API route -----------------------------------------------------------
const authMock = vi.fn()
vi.mock('@/auth', () => ({ auth: () => authMock() }))
const prismaMock = { folder: { findMany: vi.fn() }, note: { findMany: vi.fn() } }
vi.mock('@/lib/prisma', () => ({ prisma: prismaMock }))
const exportRoute = await import('@/app/api/export/route')

describe('GET /api/export', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 when signed out', async () => {
    authMock.mockResolvedValue(null)
    const res = await exportRoute.GET()
    expect(res.status).toBe(401)
    expect(prismaMock.note.findMany).not.toHaveBeenCalled()
  })

  it('returns a zip attachment of only the user\'s data', async () => {
    authMock.mockResolvedValue({ user: { id: 'u1' } })
    prismaMock.folder.findMany.mockResolvedValue([{ id: 'f', name: 'Work', parentId: null }])
    prismaMock.note.findMany.mockResolvedValue([{ title: 'Todo', content: '- [ ] ship', folderId: 'f' }])

    const res = await exportRoute.GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('application/zip')
    expect(res.headers.get('content-disposition')).toMatch(/^attachment; filename="obsidianclone-vault-\d{4}-\d{2}-\d{2}\.zip"$/)
    expect(prismaMock.folder.findMany.mock.calls[0][0].where).toEqual({ userId: 'u1' })
    expect(prismaMock.note.findMany.mock.calls[0][0].where).toEqual({ userId: 'u1' })

    const entries = unzipSync(new Uint8Array(await res.arrayBuffer()))
    expect(strFromU8(entries['Work/Todo.md'])).toBe('- [ ] ship')
  })
})
