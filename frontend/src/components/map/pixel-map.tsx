import { useEffect, useRef } from 'react'
import { ACROSS } from '@/lib/map/dots'
import { cn } from '@/lib/utils'

const PIXELS = 4 * ACROSS

type PixelMapProps = { src: string; alt?: string; className?: string }

export function PixelMap({ src, alt = '', className }: PixelMapProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const image = new Image()
    image.onload = () => {
      const ctx = ref.current?.getContext('2d')
      if (!ctx) return
      ctx.imageSmoothingQuality = 'high'
      ctx.clearRect(0, 0, PIXELS, PIXELS)
      ctx.drawImage(image, 0, 0, PIXELS, PIXELS)
    }
    image.src = src
    return () => {
      image.onload = null
    }
  }, [src])
  return (
    <canvas
      ref={ref}
      width={PIXELS}
      height={PIXELS}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={!alt}
      className={cn('pixels block', className)}
    />
  )
}
