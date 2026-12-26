'use client'

import { useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { screenApi, type ScreenImage } from '@/lib/screens'
import { cn } from '@/lib/utils'

/** 画面の画像。URL のない画像（サーバーに保存したもの）は、ログインの情報を付けて読む。 */
export function ScreenImageView({
  image,
  className,
}: {
  image: Pick<ScreenImage, 'id' | 'url' | 'caption'> & { filename?: string }
  className?: string
}) {
  const [src, setSrc] = useState(image.url)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
    setSrc(image.url)
    if (image.url) return
    let cancelled = false
    let objectUrl: string | null = null
    screenApi
      .imageBlob(image.id)
      .then((blob) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setSrc(objectUrl)
      })
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [image.id, image.url])

  if (failed) {
    return (
      <span className={cn('flex items-center justify-center bg-gray-100 text-gray-400', className)} title="画像を読み込めませんでした">
        <ImageOff className="h-4 w-4" />
      </span>
    )
  }
  if (!src) return <span className={cn('block animate-pulse bg-gray-100', className)} />
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={image.caption || image.filename || ''}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  )
}
