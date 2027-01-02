import { grown, ungrown } from '@/lib/app/grow'
import { noise } from '@/lib/app/random'

const PITCH = 8
const START = 0.08
const FULL = 0.85
const CLEAR = 6
const OPEN = 56
const ROUGH = 0.16
const SOLID = 0.88
const MISSING = { start: 0.34, end: 0.05 }

function dotSize(k: number, x: number, y: number) {
  if (k <= 0) return 0
  if (noise(x, y) < MISSING.end + (MISSING.start - MISSING.end) * (1 - Math.min(1, k))) return 0
  const side = k + (noise(y + 57, x) - 0.5) * ROUGH
  return side >= SOLID ? 1 : Math.max(0, side)
}

function textLines(el: HTMLElement) {
  const at = ungrown(el.getBoundingClientRect())
  const range = document.createRange()
  return [...(el.nextElementSibling?.querySelectorAll('h1, p') ?? [])].flatMap((text) => {
    range.selectNodeContents(text)
    return [...range.getClientRects()]
      .map(ungrown)
      .map((r) => new DOMRect(r.x - at.x, r.y - at.y, r.width, r.height))
  })
}

const away = (r: DOMRect, x: number, y: number) =>
  Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))

function halftoneMask(el: HTMLElement) {
  const by = grown()
  const [width, height] = [el.clientWidth / by, el.clientHeight / by]
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx || !width || !height) return
  const px = (window.devicePixelRatio || 1) * by
  canvas.width = Math.round(width * px)
  canvas.height = Math.round(height * px)
  const lines = textLines(el)
  for (let y = 0; y * PITCH < height; y++)
    for (let x = 0; x * PITCH < width; x++) {
      const cx = (x + 0.5) * PITCH
      const cy = (y + 0.5) * PITCH
      const near = Math.min(OPEN, ...lines.map((r) => away(r, cx, cy)))
      const room = Math.max(0, (near - CLEAR) / (OPEN - CLEAR))
      const k = Math.min(1, (cx / width - START) / (FULL - START)) * room
      const side = Math.round(dotSize(k, x, y) * PITCH * px)
      if (side < 1) continue
      ctx.globalAlpha = 0.45 + 0.55 * Math.max(0, Math.min(1, k))
      ctx.fillRect(Math.round(cx * px - side / 2), Math.round(cy * px - side / 2), side, side)
    }
  const mask = `url(${canvas.toDataURL()}) 0 0 / 100% 100% no-repeat`
  el.style.mask = mask
  el.style.setProperty('-webkit-mask', mask)
}

export function followMask(el: HTMLElement) {
  const draw = () => halftoneMask(el)
  draw()
  const size = new ResizeObserver(draw)
  size.observe(el)
  const text = el.nextElementSibling
  const words = new MutationObserver(draw)
  if (text) words.observe(text, { childList: true, characterData: true, subtree: true })
  text?.addEventListener('animationend', draw)
  return () => {
    size.disconnect()
    words.disconnect()
    text?.removeEventListener('animationend', draw)
  }
}
