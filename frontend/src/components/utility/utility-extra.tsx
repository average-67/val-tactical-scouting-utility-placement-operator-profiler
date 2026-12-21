import type { AbilityRow, AccuracyKind, ComboKind, UtilityLayer } from '@/api/generated'
import { AbilityIcon } from '@/components/shared/icons'
import { chainAbilities, kindAbility } from './utility-data'
import { Block, Note } from '@/components/shared/layout'
import { HeatCell } from '@/components/shared/heat-cell'
import { HoldsUp } from '@/components/shared/holds-up'
import { Share } from '@/components/shared/share'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useTop } from '@/hooks/use-top'
import { live, percentOf } from '@/lib/stats/shapes'
import { kindLabel } from '@/hooks/utility-view'

type LayerProps = { layer: UtilityLayer; rows: AbilityRow[] }

const row = 'flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2'

// Icons joined by short lines, the share beneath: the order of casts in the combo.
function Chain({ icons }: { icons: string[] }) {
  return (
    <span className="flex items-center" aria-hidden>
      {icons.map((a, i) => (
        <span key={`${a}${i}`} className="flex items-center">
          {i > 0 && <span className="h-px w-3 bg-border" />}
          <AbilityIcon ability={a} size={24} />
        </span>
      ))}
    </span>
  )
}

const COMBOS: Record<ComboKind, { text: string; test?: AccuracyKind }> = {
  flash_wall: { text: 'Flash and wall within 3 s', test: 'wall_flash_combo' },
  flash_combo: { text: 'Flash with a wall or a smoke within 3 s', test: 'flash_combos' },
  flash_smoke: { text: 'Flash and smoke within 3 s' },
  wall_smoke: { text: 'Wall and smoke within 3 s' },
  flash_chain: { text: 'Two flashes within 2 s' },
}

type Combo = NonNullable<UtilityLayer['combos']>[number]
type Cast = NonNullable<UtilityLayer['by_time']>[number]

const span = (t: Cast) => (t.end >= 100 ? `${t.start} s on` : `${t.start}-${t.end} s`)

// One row per kind and one more for two smokes together, the busiest kind first.
export function timeRows(times: Cast[]) {
  const kinds = [...new Set(times.map((t) => t.kind))]
  const row = (kind: string, of: (t: Cast) => Cast['rounds_two_plus'], label: string) => ({
    kind,
    label,
    cells: new Map(times.filter((t) => t.kind === kind).map((t) => [t.start, of(t) ?? undefined])),
  })
  const sum = (kind: string) =>
    times.filter((t) => t.kind === kind).reduce((n, t) => n + t.rounds_with.count, 0)
  return kinds
    .sort((a, b) => sum(b) - sum(a))
    .flatMap((k) => [
      row(k, (t) => t.rounds_with, kindLabel(k)),
      ...(times.some((t) => t.kind === k && t.rounds_two_plus?.count)
        ? [row(k, (t) => t.rounds_two_plus, `2+ ${kindLabel(k).toLowerCase()}`)]
        : []),
    ])
}

export function TimeBlock({ layer, rows }: LayerProps) {
  const { row: acc } = useAccuracyRows()
  const { by_time: times = [], smoke_by: smokes = [] } = layer
  const windows = [...new Map(times.map((t) => [t.start, t])).values()].sort(
    (a, b) => a.start - b.start,
  )
  const top = Math.max(1, ...times.map((t) => (live(t.rounds_with) ? percentOf(t.rounds_with) : 0)))
  return (
    <Block
      title="When do they use utility?"
      sub="Seconds after the buy phase. Each cell: rounds with a cast of the kind, out of all their rounds on the map."
      lead="Redder: they cast it at that time in more rounds."
    >
      {times.length === 0 ? (
        <Note>No cast by time for this filter.</Note>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-separate border-spacing-1 text-center">
            <caption className="sr-only">Rounds with a cast, by kind and time</caption>
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Kind</span>
                </th>
                {windows.map((w) => (
                  <th
                    key={w.start}
                    scope="col"
                    className="text-caption font-normal text-muted-foreground"
                  >
                    {span(w)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {timeRows(times).map((r) => (
                <tr key={r.label}>
                  <th scope="row" className="pr-3 text-left text-label font-medium">
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      {kindAbility(rows, r.kind) && (
                        <AbilityIcon ability={kindAbility(rows, r.kind)!} size={20} />
                      )}
                      {r.label}
                    </span>
                  </th>
                  {windows.map((w) => {
                    const s = r.cells.get(w.start)
                    return (
                      <HeatCell
                        key={w.start}
                        share={s}
                        top={top}
                        tip={s ? `${r.label}, ${span(w)}: ${s.count} of ${s.total} rounds` : ''}
                        empty
                      />
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {smokes.length > 0 && (
        <p className="mt-3 text-muted-foreground">
          First smoke out by {smokes[0].seconds} s:{' '}
          <Share share={smokes[0].rounds} unit="rounds" percent />{' '}
          <HoldsUp row={acc('smoke_by_window')} unit="rounds" />
        </p>
      )}
    </Block>
  )
}

// The union of two pairs that have a row of their own says nothing new, and a pair never cast goes.
export const distinctCombos = (combos: Combo[]) =>
  combos.filter((c) => c.rounds.count > 0 && c.combo !== 'flash_combo')

export function CombosBlock({ layer, rows }: LayerProps) {
  const { row: acc } = useAccuracyRows()
  const combos = useTop(
    distinctCombos(layer.combos ?? []).sort((a, b) => b.rounds.count - a.rounds.count),
    5,
  )
  return (
    <Block
      title="Which utility do they combine?"
      sub="Rounds with the pair of casts, out of their rounds with any utility cast."
    >
      {combos.rows.length === 0 ? (
        <Note>No combo for this filter.</Note>
      ) : (
        <ul className="divide-y divide-border">
          {combos.rows.map((c) => (
            <li key={c.combo} className={row}>
              <span className="flex items-center gap-3">
                <Chain icons={chainAbilities(c.combo, rows)} />
                <span>
                  {COMBOS[c.combo].text}{' '}
                  {COMBOS[c.combo].test && (
                    <HoldsUp row={acc(COMBOS[c.combo].test!)} unit="rounds" />
                  )}
                </span>
              </span>
              <Share share={c.rounds} unit="rounds" percent compact />
            </li>
          ))}
        </ul>
      )}
      {combos.toggle}
    </Block>
  )
}
