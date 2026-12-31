import { useEffect, useRef } from 'react'
import type { Picture } from '@/lib/app/winter/things'

const SOLID = 36

async function pixels(canvas: HTMLCanvasElement, src: string, tint?: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  const at = canvas.getContext('2d')
  if (!at) return
  const { width, height } = canvas
  at.globalCompositeOperation = 'source-over'
  at.clearRect(0, 0, width, height)
  at.imageSmoothingQuality = 'high'
  at.drawImage(image, 0, 0, width, height)
  const cells = at.getImageData(0, 0, width, height)
  for (let i = 3; i < cells.data.length; i += 4) cells.data[i] = cells.data[i] > SOLID ? 255 : 0
  at.putImageData(cells, 0, 0)
  if (!tint) return
  at.globalCompositeOperation = 'source-in'
  at.fillStyle = tint
  at.fillRect(0, 0, width, height)
}

type Props = { of: Picture; size: { width: number; height: number }; className?: string }

export function RealPicture({ of: { src, cells, tall, tint }, size, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (ref.current) pixels(ref.current, src, tint).catch(() => undefined)
  }, [src, tint])
  return (
    <canvas
      key={src}
      ref={ref}
      width={cells}
      height={Math.round(cells * tall)}
      style={size}
      className={className}
    />
  )
}
