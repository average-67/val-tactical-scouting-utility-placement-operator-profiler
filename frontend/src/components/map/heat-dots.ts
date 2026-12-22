const PITCH = 4 // screen pixels from dot to dot
const SOFT = 0.55
const LEAST = 0.12

export type Field = { value: (u: number, v: number) => number; colours: Uint8ClampedArray }

/** Fades the soft field already on the canvas and lays fine halftone over it: a square grows and deepens with the value. */
export function heatDots(canvas: HTMLCanvasElement, { value, colours }: Field, detail = 1) {
  const box = canvas.parentElement!
  const ctx = canvas.getContext('2d')!
  const soft = document.createElement('canvas')
  soft.width = canvas.width
  soft.height = canvas.height
  soft.getContext('2d')!.drawImage(canvas, 0, 0)
  const px = window.devicePixelRatio || 1
  const W = (canvas.width = Math.round(box.clientWidth * px * detail))
  const H = (canvas.height = Math.round(box.clientHeight * px * detail))
  ctx.globalAlpha = SOFT
  ctx.drawImage(soft, 0, 0, W, H)
  ctx.globalAlpha = 1
  const step = PITCH * px
  for (let y = step / 2; y < H; y += step)
    for (let x = step / 2; x < W; x += step) {
      const t = value(x / W, y / H)
      if (t < LEAST) continue
      const side = Math.max(1, Math.round(t * step * 0.9))
      const c = Math.round(t * 255) * 3
      ctx.fillStyle = `rgb(${colours[c]} ${colours[c + 1]} ${colours[c + 2]})`
      ctx.fillRect(Math.round(x - side / 2), Math.round(y - side / 2), side, side)
    }
}
