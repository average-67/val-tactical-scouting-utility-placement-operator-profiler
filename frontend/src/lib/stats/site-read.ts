import type { Rate, SiteHit, SiteReadCell, SiteReadOut } from '@/api/generated'

export type SiteRow = {
  by_s: number
  area: string
  rounds: Rate
  hits: { hit: SiteHit; league: Rate | null }[]
}

export function siteRows(out: SiteReadOut): SiteRow[] {
  const times = [...new Set(out.cells.map((c) => c.by_s))].sort((a, b) => a - b)
  return times.flatMap((t) => {
    const top = out.cells
      .filter((c) => c.by_s === t)
      .reduce<SiteReadCell | undefined>(
        (a, c) => (!a || c.rounds.x > a.rounds.x ? c : a),
        undefined,
      )
    if (!top) return []
    const lg = out.league.find((c) => c.by_s === t && c.area === top.area)
    return [
      {
        by_s: t,
        area: top.area,
        rounds: top.rounds,
        hits: top.hits.slice(0, 3).map((hit) => ({
          hit,
          league: lg?.hits.find((h) => h.site === hit.site)?.rate ?? null,
        })),
      },
    ]
  })
}

export function strongest(rows: SiteRow[]): { row: SiteRow; hit: SiteHit } | undefined {
  const all = rows
    .filter((r) => !r.rounds.thin && !r.rounds.hidden && r.area !== 'mixed')
    .flatMap((row) =>
      row.hits
        .filter((h) => !h.hit.rate.thin && !h.hit.rate.hidden)
        .map((h) => ({ row, hit: h.hit })),
    )
  return all.sort((a, b) => b.hit.rate.x / b.hit.rate.n - a.hit.rate.x / a.hit.rate.n)[0]
}
