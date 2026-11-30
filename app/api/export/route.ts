export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { createVaultZip, exportFileName } from '@/lib/vault-export'

/** GET /api/export — download the signed-in user's whole vault as a zip of markdown files. */
export async function GET() {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = (session.user as any).id

  const [folders, notes] = await Promise.all([
    prisma.folder.findMany({ where: { userId }, select: { id: true, name: true, parentId: true } }),
    prisma.note.findMany({
      where: { userId },
      select: { title: true, content: true, folderId: true, updatedAt: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    }),
  ])

  const zip = createVaultZip(folders, notes)
  return new NextResponse(Buffer.from(zip), {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${exportFileName()}"`,
      'Content-Length': String(zip.byteLength),
      'Cache-Control': 'no-store',
    },
  })
}
