export type Scope = { window: string }

export const scopeOf = (res?: { status: number; data: unknown }): Scope | undefined => {
  if (res?.status !== 200) return undefined
  const { window } = res.data as { window?: { key: string } }
  return window && { window: window.key }
}
