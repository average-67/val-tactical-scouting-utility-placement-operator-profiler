import { ACROSS, type Dot, sizeOf } from '@/lib/map/dots'

const WIDEST = 4096
const FAINT = 0.16

type Look = { more: string[]; fewer: string[]; lit?: boolean[]; detail: number }

function resolve(canvas: HTMLCanvasElement, css: string) {
  canvas.style.transition = 'none'
  canvas.style.color = css
  return getComputedStyle(canvas).color
}

export function paintDots(canvas: HTMLCanvasElement, dots: Dot[], look: Look) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const wide = canvas.parentElement!.clientWidth * (window.devicePixelRatio || 1) * look.detail
  const size = Math.min(WIDEST, Math.round(wide))
  canvas.width = canvas.height = size
  const [more, fewer] = [look.more, look.fewer].map((ramp) => ramp.map((c) => resolve(canvas, c)))
  dots.forEach(({ u, v, t, level }, i) => {
    const side = Math.max(1, Math.round((size / ACROSS) * sizeOf(level)))
    ctx.globalAlpha = look.lit?.[i] === false ? FAINT : 1
    ctx.fillStyle = (t > 0 ? more : fewer)![level - 1]!
    ctx.fillRect(Math.round(u * size - side / 2), Math.round(v * size - side / 2), side, side)
  })
}
