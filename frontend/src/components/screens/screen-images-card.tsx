'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { FileDropZone } from '@/components/ui/file-drop-zone'
import { useToast } from '@/components/ui/use-toast'
import { useSyncedDraft } from '@/hooks/use-synced-draft'
import { sortByFilename } from '@/lib/screen-images'
import { screenApi, type ScreenImage, type ScreenSpec } from '@/lib/screens'
import { ScreenImageView } from './screen-image-view'

/** 画面の画像。足す・説明を書く・外す・大きく見る。 */
export function ScreenImagesCard({
  screen,
  canEdit,
  onChanged,
}: {
  screen: ScreenSpec
  canEdit: boolean
  onChanged: () => Promise<void>
}) {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  const [zoomed, setZoomed] = useState<ScreenImage | null>(null)

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await work()
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : '画像を保存できませんでした', variant: 'destructive' })
    } finally {
      await onChanged()
      setBusy(false)
    }
  }

  return (
    <Card className="border-gray-200 bg-white">
      <CardContent className="space-y-3 p-4">
        <h2 className="text-sm font-semibold">画像</h2>
        {screen.images.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {screen.images.map((image) => (
              <li key={image.id} className="overflow-hidden rounded-md border border-gray-200">
                <button type="button" onClick={() => setZoomed(image)} className="block w-full bg-gray-50" title="大きく見る">
                  <ScreenImageView image={image} className="h-44 w-full object-contain" />
                </button>
                <div className="flex items-center gap-1 border-t border-gray-200 px-2 py-1">
                  <Caption
                    image={image}
                    canEdit={canEdit}
                    onSave={(caption) => void run(() => screenApi.updateImage(image.id, { caption }))}
                  />
                  {canEdit && (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`${image.filename} を外す`}
                      onClick={() => {
                        if (confirm(`画像「${image.filename}」を外しますか？`)) void run(() => screenApi.removeImage(image.id))
                      }}
                      className="flex-shrink-0 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          !canEdit && <p className="text-sm text-gray-400">画像はまだありません。</p>
        )}
        {canEdit && (
          <FileDropZone
            accept="image/png,image/jpeg,image/webp,image/gif"
            busy={busy}
            onFiles={(files) =>
              void run(async () => {
                for (const file of sortByFilename(files)) await screenApi.uploadImage(screen.projectId, screen.id, file)
              })
            }
          >
            <span>画像をここに置くか、押して選んでください（1枚 4MB まで）</span>
          </FileDropZone>
        )}
      </CardContent>

      {zoomed && (
        <Dialog open onOpenChange={(open) => !open && setZoomed(null)}>
          <DialogContent className="max-w-6xl bg-white text-gray-900">
            <DialogTitle className="pr-8 text-sm">{zoomed.caption || zoomed.filename}</DialogTitle>
            <ScreenImageView image={zoomed} className="mx-auto max-h-[78vh] min-h-[12rem] max-w-full object-contain" />
          </DialogContent>
        </Dialog>
      )}
    </Card>
  )
}

function Caption({
  image,
  canEdit,
  onSave,
}: {
  image: ScreenImage
  canEdit: boolean
  onSave: (caption: string | null) => void
}) {
  const saved = image.caption ?? ''
  const [draft, setDraft] = useSyncedDraft(saved)
  if (!canEdit) return <p className="min-w-0 flex-1 break-words px-1 py-1 text-xs text-gray-600">{saved || image.filename}</p>
  return (
    <input
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft.trim() !== saved && onSave(draft.trim() || null)}
      placeholder={image.filename}
      aria-label={`${image.filename} の説明`}
      className="min-w-0 flex-1 rounded border border-transparent px-1 py-1 text-xs hover:border-gray-200 focus:border-primary focus:outline-none"
    />
  )
}
