export const ok = <T extends { status: number; data: unknown }>(r?: T) => (r?.status === 200 ? (r.data as Extract<T, { status: 200 }>['data']) : undefined)
