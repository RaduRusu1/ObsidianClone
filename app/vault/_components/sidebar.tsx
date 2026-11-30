'use client'

import { useState, useMemo } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  FolderPlus, FilePlus, ChevronRight, ChevronDown, Folder, FileText,
  MoreHorizontal, Pencil, Trash2, Hash, Download
} from 'lucide-react'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'

interface FolderData { id: string; name: string; parentId: string | null }
interface NoteData { id: string; title: string; folderId: string | null; tags: { tag: { id: string; name: string } }[]; content: string; updatedAt: string }

interface SidebarProps {
  folders: FolderData[]
  notes: NoteData[]
  activeNoteId: string | null
  onOpenNote: (id: string) => void
  onCreateNote: (folderId?: string | null) => void
  onDeleteNote: (id: string) => void
  onCreateFolder: (name: string, parentId?: string | null) => void
  onRenameFolder: (id: string, name: string) => void
  onDeleteFolder: (id: string) => void
  onRenameNote: (id: string, title: string) => void
  onMoveNote: (id: string, folderId: string | null) => void
}

export function Sidebar({
  folders, notes, activeNoteId, onOpenNote, onCreateNote, onDeleteNote,
  onCreateFolder, onRenameFolder, onDeleteFolder, onRenameNote, onMoveNote,
}: SidebarProps) {
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set())
  const [newFolderName, setNewFolderName] = useState('')
  const [showNewFolder, setShowNewFolder] = useState(false)
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null)
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')

  // All unique tags
  const allTags = useMemo(() => {
    const tagMap = new Map<string, { id: string; name: string; count: number }>()
    for (const note of notes ?? []) {
      for (const nt of note?.tags ?? []) {
        const existing = tagMap.get(nt?.tag?.id)
        if (existing) {
          existing.count++
        } else {
          tagMap.set(nt?.tag?.id, { id: nt?.tag?.id, name: nt?.tag?.name, count: 1 })
        }
      }
    }
    return [...tagMap.values()].sort((a, b) => (a?.name ?? '').localeCompare(b?.name ?? ''))
  }, [notes])

  const toggleFolder = (id: string) => {
    setExpandedFolders(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const rootFolders = (folders ?? []).filter(f => !f?.parentId)
  const rootNotes = (notes ?? []).filter(n => !n?.folderId)

  function getChildFolders(parentId: string) {
    return (folders ?? []).filter(f => f?.parentId === parentId)
  }

  function getNotesInFolder(folderId: string) {
    return (notes ?? []).filter(n => n?.folderId === folderId)
  }

  function handleExportVault() {
    // Navigating an <a download> to the endpoint lets the browser stream the zip straight to disk.
    const a = document.createElement('a')
    a.href = '/api/export'
    a.download = `obsidianclone-vault-${new Date().toISOString().slice(0, 10)}.zip`
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  function handleCreateFolder() {
    if (newFolderName.trim()) {
      onCreateFolder(newFolderName.trim())
      setNewFolderName('')
      setShowNewFolder(false)
    }
  }

  function renderFolder(folder: FolderData, depth: number = 0) {
    const isExpanded = expandedFolders.has(folder.id)
    const childFolders = getChildFolders(folder.id)
    const folderNotes = getNotesInFolder(folder.id)
    const isEditing = editingFolderId === folder.id

    return (
      <div key={folder.id}>
        <div
          className={cn(
            'group flex items-center gap-1 px-2 py-1 rounded-sm cursor-pointer hover:bg-accent/50 text-sm',
          )}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
          onClick={() => toggleFolder(folder.id)}
        >
          {isExpanded ? <ChevronDown className="h-3 w-3 flex-shrink-0 text-muted-foreground" /> : <ChevronRight className="h-3 w-3 flex-shrink-0 text-muted-foreground" />}
          <Folder className="h-3.5 w-3.5 flex-shrink-0 text-primary/70" />
          {isEditing ? (
            <Input
              className="h-5 text-xs px-1"
              value={editValue}
              onChange={(e: any) => setEditValue(e.target.value)}
              onBlur={() => { onRenameFolder(folder.id, editValue); setEditingFolderId(null) }}
              onKeyDown={(e: any) => { if (e.key === 'Enter') { onRenameFolder(folder.id, editValue); setEditingFolderId(null) } }}
              autoFocus
              onClick={(e: any) => e.stopPropagation()}
            />
          ) : (
            <span className="truncate flex-1 text-xs">{folder?.name}</span>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild onClick={(e: any) => e.stopPropagation()}>
              <Button variant="ghost" size="icon-sm" className="h-5 w-5 opacity-0 group-hover:opacity-100">
                <MoreHorizontal className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem onClick={() => onCreateNote(folder.id)}>
                <FilePlus className="h-3.5 w-3.5 mr-2" /> New Note
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setEditingFolderId(folder.id); setEditValue(folder.name) }}>
                <Pencil className="h-3.5 w-3.5 mr-2" /> Rename
              </DropdownMenuItem>
              <DropdownMenuItem className="text-destructive" onClick={() => onDeleteFolder(folder.id)}>
                <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {isExpanded && (
          <>
            {childFolders.map(cf => renderFolder(cf, depth + 1))}
            {folderNotes.map(n => renderNote(n, depth + 1))}
          </>
        )}
      </div>
    )
  }

  function renderNote(note: NoteData, depth: number = 0) {
    const isActive = activeNoteId === note.id
    const isEditing = editingNoteId === note.id

    return (
      <div
        key={note.id}
        className={cn(
          'group flex items-center gap-1 px-2 py-1 rounded-sm cursor-pointer text-sm',
          isActive ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/50'
        )}
        style={{ paddingLeft: `${depth * 12 + 20}px` }}
        onClick={() => !isEditing && onOpenNote(note.id)}
      >
        <FileText className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
        {isEditing ? (
          <Input
            className="h-5 text-xs px-1"
            value={editValue}
            onChange={(e: any) => setEditValue(e.target.value)}
            onBlur={() => { onRenameNote(note.id, editValue); setEditingNoteId(null) }}
            onKeyDown={(e: any) => { if (e.key === 'Enter') { onRenameNote(note.id, editValue); setEditingNoteId(null) } }}
            autoFocus
            onClick={(e: any) => e.stopPropagation()}
          />
        ) : (
          <span className="truncate flex-1 text-xs">{note?.title || 'Untitled'}</span>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={(e: any) => e.stopPropagation()}>
            <Button variant="ghost" size="icon-sm" className="h-5 w-5 opacity-0 group-hover:opacity-100">
              <MoreHorizontal className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem onClick={() => { setEditingNoteId(note.id); setEditValue(note.title) }}>
              <Pencil className="h-3.5 w-3.5 mr-2" /> Rename
            </DropdownMenuItem>
            <DropdownMenuItem className="text-destructive" onClick={() => onDeleteNote(note.id)}>
              <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-2 flex items-center gap-1 border-b border-border">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex-1 pl-1">Explorer</span>
        <Button variant="ghost" size="icon-sm" onClick={() => setShowNewFolder(true)} title="New Folder">
          <FolderPlus className="h-3.5 w-3.5" />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={() => onCreateNote()} title="New Note">
          <FilePlus className="h-3.5 w-3.5" />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={handleExportVault} title="Export vault (.zip)" aria-label="Export vault as zip">
          <Download className="h-3.5 w-3.5" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-1">
          {showNewFolder && (
            <div className="flex items-center gap-1 px-2 py-1">
              <Input
                className="h-5 text-xs px-1"
                placeholder="Folder name"
                value={newFolderName}
                onChange={(e: any) => setNewFolderName(e.target.value)}
                onKeyDown={(e: any) => { if (e.key === 'Enter') handleCreateFolder(); if (e.key === 'Escape') setShowNewFolder(false) }}
                onBlur={() => { if (!newFolderName.trim()) setShowNewFolder(false) }}
                autoFocus
              />
            </div>
          )}
          {rootFolders.map(f => renderFolder(f))}
          {rootNotes.map(n => renderNote(n))}
        </div>

        {/* Tags section */}
        {allTags.length > 0 && (
          <div className="p-1 border-t border-border mt-2">
            <div className="px-2 py-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tags</span>
            </div>
            {allTags.map(tag => (
              <div key={tag.id} className="flex items-center gap-1.5 px-3 py-1 text-xs text-muted-foreground hover:text-foreground cursor-default">
                <Hash className="h-3 w-3 text-primary/60" />
                <span>{tag?.name}</span>
                <span className="ml-auto text-[10px] opacity-60">{tag?.count}</span>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  )
}
