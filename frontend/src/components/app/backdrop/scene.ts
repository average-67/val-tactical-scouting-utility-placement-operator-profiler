export type Rgb = number[]

export type SceneContext = {
  ctx: CanvasRenderingContext2D
  canvas: HTMLCanvasElement
  width: number
  height: number
  dpr: number
  colours: { ink: Rgb; brand: Rgb }
  light: boolean
  speed?: number
  pointer: { x: number; y: number; on: boolean }
  /** clicks the scene has not answered yet */
  clicks: { x: number; y: number }[]
}

export type Scene = {
  layout(c: SceneContext): void
  frame(c: SceneContext, now: number, dt: number): void
  dispose?(): void
}
