export type ZoomView = { s: number; tx: number; ty: number }

export const WHOLE_VIEW: ZoomView = { s: 1, tx: 0, ty: 0 }
export const MOST_ZOOM = 4
export const ZOOM_STEP = 1.5

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

const inside = ({ s, tx, ty }: ZoomView): ZoomView => ({
  s,
  tx: clamp(tx, 1 - s, 0),
  ty: clamp(ty, 1 - s, 0),
})

export type MapArea = { name: string; u: number; v: number }

const AREA_ZOOM = 2

export const areaView = ({ u, v }: Pick<MapArea, 'u' | 'v'>): ZoomView =>
  inside({ s: AREA_ZOOM, tx: 0.5 - u * AREA_ZOOM, ty: 0.5 - v * AREA_ZOOM })

export const sameView = (a: ZoomView, b: ZoomView) => a.s === b.s && a.tx === b.tx && a.ty === b.ty

export function zoomAt(view: ZoomView, factor: number, fx = 0.5, fy = 0.5): ZoomView {
  const s = clamp(view.s * factor, 1, MOST_ZOOM)
  const grown = s / view.s
  return inside({ s, tx: fx - (fx - view.tx) * grown, ty: fy - (fy - view.ty) * grown })
}

export const panBy = (view: ZoomView, dx: number, dy: number): ZoomView =>
  inside({ ...view, tx: view.tx + dx, ty: view.ty + dy })
