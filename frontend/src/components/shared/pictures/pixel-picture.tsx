import { useEffect, useRef } from 'react'
import { ACROSS } from '@/lib/map/dots'
import { cn } from '@/lib/utils'

type PixelPictureProps = { src: string; alt?: string; pixels?: number; className?: string }

export function PixelPicture({ src, alt = '', pixels = 4 * ACROSS, className }: PixelPictureProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const image = new Image()
    image.onload = () => {
      const canvas = ref.current
      const ctx = canvas?.getContext('2d')
      if (!ctx) return
      canvas!.width = pixels
      canvas!.height = Math.round((pixels * image.naturalHeight) / image.naturalWidth)
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(image, 0, 0, canvas!.width, canvas!.height)
    }
    image.src = src
    return () => {
      image.onload = null
    }
  }, [src, pixels])
  return (
    <canvas
      ref={ref}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={!alt}
      className={cn('pixels block', className)}
    />
  )
}
