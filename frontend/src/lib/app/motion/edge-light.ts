const TOP_BAR = 64

function follow({ target, clientX, clientY }: PointerEvent) {
  const tile = (target as Element).closest<HTMLElement>('.tile')
  if (!tile) return
  const { left, top, right, bottom } = tile.getBoundingClientRect()
  const [x, y] = [clientX - left, clientY - top]
  const toEdgesInView = [x, right - clientX]
  if (top > TOP_BAR) toEdgesInView.push(y)
  if (bottom < innerHeight) toEdgesInView.push(bottom - clientY)
  tile.style.setProperty('--mx', `${x}px`)
  tile.style.setProperty('--my', `${y}px`)
  tile.style.setProperty('--edge', `${Math.min(...toEdgesInView)}px`)
}

export function followEdge(root: HTMLElement = document.documentElement) {
  root.addEventListener('pointerover', follow)
  root.addEventListener('pointermove', follow)
}
