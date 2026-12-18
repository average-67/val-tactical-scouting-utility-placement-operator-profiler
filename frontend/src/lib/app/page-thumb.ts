export const MIN_THUMB = 32

export function pageThumb(scrollTop: number, scrollHeight: number, viewHeight: number) {
  const room = scrollHeight - viewHeight
  if (room <= 0 || viewHeight <= MIN_THUMB) return null
  const height = Math.max(MIN_THUMB, (viewHeight * viewHeight) / scrollHeight)
  const travel = viewHeight - height
  const top = (Math.min(Math.max(scrollTop, 0), room) / room) * travel
  return { height, top, ratio: room / travel }
}
