export const ok = <T extends { status: number; data: unknown }>(r?: T) =>
  r?.status === 200 ? (r.data as Extract<T, { status: 200 }>['data']) : undefined

export const errorOf = (res: { status: number; data: unknown } | undefined) =>
  res && res.status !== 200
    ? ((res.data ?? {}) as { code?: string; params?: Record<string, string | number> })
    : undefined
