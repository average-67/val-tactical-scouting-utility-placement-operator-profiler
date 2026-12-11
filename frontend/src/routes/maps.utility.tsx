import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useMapsUtility } from '@/api/generated'
import type { Rate } from '@/api/generated'
import { AbilityIcon, BarList, Block, Grid2, KpiStrip, Note, Seg, useTop, Verdict } from '@/components/scout/dash'
import type { Line } from '@/components/scout/dash'
import { MapImage } from '@/components/scout/map-image'
import { CellDots, Minimap } from '@/components/scout/minimap'
import { MapSelect, useMapOrDefault } from '@/components/scout/pickers'
import { PageHead } from '@/components/scout/shell'
import { Kpi } from '@/components/scout/viz'
import { RateText } from '@/components/scout/rate'
import { abilityTitle, cells } from '@/lib/layer'
import { mapTitle } from '@/lib/format'

export const Route = createFileRoute('/maps/utility')({ component: Utility })

const SIDES = [
  ['both', 'Both sides'],
  ['attacker', 'Attack'],
  ['defender', 'Defence'],
] as const

/** Casts counted in the marked cells: a share of all casts in those cells. */
const casts = (x: number, n: number): Rate => ({ x, n, unit: 'casts', hidden: false, low: null, high: null, thin: n < 8 })

function Utility() {
  const { team, window, map: mapParam } = Route.useSearch()
  const map = useMapOrDefault(team, window, mapParam)
  const q = useMapsUtility(team, { map: map ?? '', window }, { query: { enabled: !!map } as never })
  const [side, setSide] = useState<'both' | 'attacker' | 'defender'>('both')
  const [ability, setAbility] = useState<string>()
  const [hover, setHover] = useState<string>()
  const layer = q.data?.status === 200 ? q.data.data : undefined
  const all = layer ? cells(layer) : []
  const sum = (f: (c: (typeof all)[number]) => boolean) => all.filter(f).reduce((t, c) => t + c.count, 0)
  const total = sum(() => true)
  const bySide = all.filter((c) => side === 'both' || c.side === side)
  const sideTotal = bySide.reduce((t, c) => t + c.count, 0)
  const totals = Object.entries(bySide.reduce<Record<string, number>>((t, c) => ({ ...t, [c.ability ?? '']: (t[c.ability ?? ''] ?? 0) + c.count }), {})).sort((a, b) => b[1] - a[1])
  const on = hover ?? ability
  const shown = bySide.filter((c) => !on || c.ability === on)
  const topOn = (s: string) => {
    const t = Object.entries(all.filter((c) => c.side === s).reduce<Record<string, number>>((m, c) => ({ ...m, [c.ability ?? '']: (m[c.ability ?? ''] ?? 0) + c.count }), {})).sort((a, b) => b[1] - a[1])[0]
    return t && { ability: t[0], x: t[1], n: sum((c) => c.side === s) }
  }
  const lines: Line[] = []
  for (const [s, name] of [['attacker', 'attack'], ['defender', 'defence']] as const) {
    const t = topOn(s)
    if (t && t.n >= 8)
      lines.push({ lead: `On ${name}, ${abilityTitle(t.ability).toLowerCase()} is cast most.`, rest: <><RateText rate={casts(t.x, t.n)} /> in the marked cells.</> })
  }
  const rows = useTop(totals, 10)
  return (
    <>
      <PageHead>
        <MapSelect required fallback={map} />
      </PageHead>
      {q.data && q.data.status !== 200 && <p className="mt-10 text-muted-foreground">No utility casts on this map in this window.</p>}
      {layer && map && (
        <>
          <Verdict
            question={`Where does their utility go on ${mapTitle(map)}?`}
            lines={lines}
            empty="Too few casts in the marked cells to name a favourite ability."
            image={<MapImage map={map} width={400} height={88} className="h-full w-full rounded-none bg-transparent" />}
          />
          <KpiStrip>
            <Kpi label="Attack casts in marked cells" rate={casts(sum((c) => c.side === 'attacker'), total)} />
            <Kpi label="Defence casts in marked cells" rate={casts(sum((c) => c.side === 'defender'), total)} />
            {Object.entries(all.reduce<Record<string, number>>((m, c) => ({ ...m, [c.ability ?? '']: (m[c.ability ?? ''] ?? 0) + c.count }), {}))
              .sort((a, b) => b[1] - a[1])
              .slice(0, 2)
              .map(([a, n]) => (
                <Kpi key={a} label={`${abilityTitle(a)}, both sides`} rate={casts(n, total)} />
              ))}
          </KpiStrip>
          <Grid2>
            <Block title="Where do they cast from?" sub="Where the caster stood, not where the ability landed; cells with 8 or more casts, dot size is the casts there. Red attack, teal defence">
              <Minimap map={map} size={560}>
                <CellDots cells={shown} />
              </Minimap>
            </Block>
            <Block title="Which abilities do they use?" sub="Share of casts in the marked cells; click or hover an ability to show only its casts on the map">
              <div className="mb-4">
                <Seg label="Side" value={side} options={SIDES} onChange={setSide} />
              </div>
              <BarList
                hl={on}
                onHover={setHover}
                onPick={(a) => setAbility(ability === a ? undefined : a)}
                refName="none"
                items={rows.rows.map(([a, n]) => ({ key: a, label: abilityTitle(a), icon: <AbilityIcon ability={a} />, rate: casts(n, sideTotal) }))}
              />
              {rows.toggle}
              {totals.length === 0 && <Note>No casts for this side.</Note>}
            </Block>
          </Grid2>
        </>
      )}
    </>
  )
}
