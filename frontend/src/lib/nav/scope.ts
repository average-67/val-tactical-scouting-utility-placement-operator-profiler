// What an answer counts: its window and the team's maps behind it (the top-level `window` and `games`).
export type Scope = { window: string; games: number }

export const scopeOf = (res?: { status: number; data: unknown }): Scope | undefined => {
  if (res?.status !== 200) return undefined
  const d = res.data as { window?: { key: string }; games?: number }
  return d.window !== undefined && d.games !== undefined
    ? { window: d.window.key, games: d.games }
    : undefined
}
