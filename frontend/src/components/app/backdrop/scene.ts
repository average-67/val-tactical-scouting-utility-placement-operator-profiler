export type Rgb = number[]

export type Ring = { x: number; y: number; far: number }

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
  rings: Ring[]
}

export type Scene = {
  layout(c: SceneContext): void
  frame(c: SceneContext, now: number, dt: number): void
  dispose?(): void
}
