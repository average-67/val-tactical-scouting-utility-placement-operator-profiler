export type Scope = { window: string; games: number }

export const scopeOf = (res?: { status: number; data: unknown }): Scope | undefined => {
  if (res?.status !== 200) return undefined
  const d = res.data as { window?: { key: string }; games?: number }
  return d.window !== undefined && d.games !== undefined
    ? { window: d.window.key, games: d.games }
    : undefined
}

/** Every map they played, for a page that has no map picked yet. */
export const playedScope = (
  played: Map<string, number | null>,
  window = 'all',
): Scope | undefined => {
  const games = [...played.values()].reduce<number>((sum, n) => sum + (n ?? 0), 0)
  return games ? { window, games } : undefined
}
