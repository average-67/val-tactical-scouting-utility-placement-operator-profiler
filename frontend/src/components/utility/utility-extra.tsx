import type { CSSProperties } from 'react'
import type { AbilityRow, AccuracyKind, ComboKind, UtilityLayer } from '@/api/generated'
import { GoLink, GoPicture } from '@/components/shared/go'
import { AbilityIcon } from '@/components/shared/icons'
import { useLinks } from '@/hooks/use-links'
import { chainAbilities, kindAbility } from './utility-data'
import { BarList } from '@/components/shared/bars'
import { Block, Note } from '@/components/shared/layout'
import { HeatCell } from '@/components/shared/heat-cell'
import { Table } from '@/components/ui/table'
import { HoldsUp } from '@/components/shared/holds-up'
import { Share } from '@/components/shared/share'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useTop } from '@/components/shared/use-top'
import { percentOf, solid } from '@/lib/stats/shapes'
import { kindLabel } from '@/hooks/utility-view'
import { gamesLine, tip } from '@/lib/stats/tip'
import { abilityTitle } from '@/lib/map/layer'

type LayerProps = { layer: UtilityLayer; rows: AbilityRow[]; map?: string }

type ChainProps = { icons: string[]; map?: string }

function Chain({ icons, map }: ChainProps) {
  const links = useLinks()
  return (
    <span className="flex items-center">
      {icons.map((a, i) => (
        <span key={`${a}${i}`} className="flex items-center">
          {i > 0 && <span aria-hidden className="h-px w-3 bg-border" />}
          <GoPicture
            go={icons.indexOf(a) === i ? links.ability(a, map) : undefined}
            label={abilityTitle(a)}
            className="tap"
          >
            <AbilityIcon ability={a} size={24} />
          </GoPicture>
        </span>
      ))}
    </span>
  )
}

const COMBOS: Record<ComboKind, { text: string; test?: AccuracyKind }> = {
  flash_wall: { text: 'Flash and wall', test: 'wall_flash_combo' },
  flash_combo: { text: 'Flash with a wall or a smoke', test: 'flash_combos' },
  flash_smoke: { text: 'Flash and smoke' },
  wall_smoke: { text: 'Wall and smoke' },
  flash_chain: { text: 'Two flashes' },
}

type Combo = NonNullable<UtilityLayer['combos']>[number]
type Cast = NonNullable<UtilityLayer['by_time']>[number]

const span = (t: Cast) =>
  t.end >= 100 ? `${t.start}\u00a0s and\u00a0later` : `${t.start} to ${t.end}\u00a0s`

function timeRows(times: Cast[]) {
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

export function TimeBlock({ layer, rows, map }: LayerProps) {
  const links = useLinks()
  const { row: acc } = useAccuracyRows()
  const { by_time: times = [], smoke_by: smokes = [] } = layer
  const windows = [...new Map(times.map((t) => [t.start, t])).values()].sort(
    (a, b) => a.start - b.start,
  )
  const top = Math.max(
    1,
    ...times.map((t) => (solid(t.rounds_with) ? percentOf(t.rounds_with) : 0)),
  )
  return (
    <Block
      mark="smoke"
      title="When do they use utility?"
      sub="Seconds after the buy phase. Each number: rounds with a cast of the kind at that time. Point at it to see out of how many rounds."
      lead="Stronger colour: they cast it at that time in more rounds."
    >
      {times.length === 0 ? (
        <Note>No cast by time for this filter.</Note>
      ) : (
        <Table label="Utility by time" className="min-w-[580px] [&_:is(td,th)]:px-2">
          <caption className="sr-only">Rounds with a cast, by kind and time</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Kind</span>
              </th>
              {windows.map((w) => (
                <th key={w.start} scope="col" className="text-balance">
                  {span(w)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {timeRows(times).map((r) => (
              <tr key={r.label} style={{ '--kind': `var(--kind-${r.kind})` } as CSSProperties}>
                <th scope="row" className="font-medium">
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    {kindAbility(rows, r.kind) && (
                      <AbilityIcon
                        ability={kindAbility(rows, r.kind)!}
                        size={22}
                        className="bg-(--kind)"
                      />
                    )}
                    <GoLink go={links.kind(r.kind, map)}>{r.label}</GoLink>
                  </span>
                </th>
                {windows.map((w) => {
                  const s = r.cells.get(w.start)
                  return (
                    <td key={w.start}>
                      <HeatCell
                        sm
                        share={s}
                        tip={s && tip(`${r.label}, ${span(w)}`, gamesLine(s, 'rounds'))}
                        depth={s ? percentOf(s) / top : 0}
                        heat="var(--kind)"
                      />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {smokes.length > 0 && (
        <p className="mt-3 text-muted-foreground">
          First smoke out by {smokes[0].by_s}&nbsp;s:{' '}
          <Share share={smokes[0].rounds} unit="rounds" percent />
          <span className="whitespace-nowrap">
            &nbsp;
            <HoldsUp row={acc('smoke_by_window')} unit="rounds" />
          </span>
        </p>
      )}
    </Block>
  )
}

const distinctCombos = (combos: Combo[]) =>
  combos.filter((c) => c.rounds.count > 0 && c.combo !== 'flash_combo')

export function CombosBlock({ layer, rows, map }: LayerProps) {
  const { row: acc } = useAccuracyRows()
  const combos = useTop(
    'combos',
    distinctCombos(layer.combos ?? []).sort((a, b) => b.rounds.count - a.rounds.count),
    5,
  )
  return (
    <Block
      mark="flash"
      title="Which utility do they combine?"
      lead="Longer bar: they do it in more rounds."
      sub="Rounds with the pair of casts, out of their rounds with any utility cast."
      few="rounds"
    >
      {combos.rows.length === 0 ? (
        <Note>No combo for this filter.</Note>
      ) : (
        <div className="[--label:14rem]">
          <BarList
            items={combos.rows.map((c) => {
              const { text, test } = COMBOS[c.combo]
              return {
                key: c.combo,
                name: text,
                label: <span className="whitespace-normal">{text}</span>,
                icon: <Chain icons={chainAbilities(c.combo, rows)} map={map} />,
                share: c.rounds,
                test: { row: test && acc(test), unit: 'rounds' },
              }
            })}
          />
        </div>
      )}
      {combos.toggle}
    </Block>
  )
}
