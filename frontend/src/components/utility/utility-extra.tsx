import type { AbilityRow, AccuracyKind, ComboKind, UtilityLayer } from '@/api/generated'
import { AbilityIcon } from '@/components/shared/icons'
import { chainAbilities, kindAbility } from './utility-data'
import { Block, Note } from '@/components/shared/layout'
import { HoldsUp } from '@/components/shared/holds-up'
import { Share } from '@/components/shared/share'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useTop } from '@/hooks/use-top'
import { capitalise, sideWord } from '@/lib/text/format'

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

export function StackedBlock({ layer, rows }: LayerProps) {
  const { row: acc } = useAccuracyRows()
  const { stacked: found = [], stacked_rounds: tested } = layer
  const stacked = useTop(
    [...found].sort((a, b) => b.rounds.count - a.rounds.count),
    5,
  )
  return (
    <Block
      title="Where do they stack utility?"
      sub="Rounds with 3 or more casts of one kind from one named area, out of their rounds on that side. A record of what they did."
    >
      {tested && (
        <p className="mb-3">
          Defence rounds with 3 or more placed abilities anywhere on the map:{' '}
          <Share share={tested} unit="rounds" percent />{' '}
          <HoldsUp row={acc('stacked_placeables')} unit="rounds" />
        </p>
      )}
      {found.length === 0 ? (
        <Note>No area with a stack for this filter.</Note>
      ) : (
        <ul className="divide-y divide-border">
          {stacked.rows.map((s) => (
            <li key={`${s.side}${s.area}${s.kind}`} className={row}>
              <span className="flex items-center gap-2">
                {kindAbility(rows, s.kind) && (
                  <AbilityIcon ability={kindAbility(rows, s.kind)!} size={22} />
                )}
                <span>
                  {s.area}, {s.kind}{' '}
                  <span className="text-muted-foreground">on {sideWord(s.side)}</span>
                </span>
              </span>
              <Share share={s.rounds} unit="rounds" percent compact />
            </li>
          ))}
        </ul>
      )}
      {stacked.toggle}
    </Block>
  )
}

const span = (start: number, end: number) =>
  end >= 100 ? `${start} s and later` : `${start}-${end} s`

export function TimeBlock({ layer }: Pick<LayerProps, 'layer'>) {
  const { row: acc } = useAccuracyRows()
  const { by_time: times = [], smoke_by: smokes = [] } = layer
  // the most frequent kind and window first: the habit to expect leads
  const top = useTop(
    [...times].sort((a, b) => b.rounds_with.count - a.rounds_with.count),
    5,
  )
  return (
    <Block
      title="When do they use utility?"
      sub="Rounds with a cast of the kind in each window after the buy phase, out of their rounds on the map, most rounds first. A record of what they did."
    >
      {smokes.length > 0 && (
        <p className="mb-3">
          First smoke cast by {smokes[0].seconds} s:{' '}
          <Share share={smokes[0].rounds} unit="rounds" percent />{' '}
          <HoldsUp row={acc('smoke_by_window')} unit="rounds" />
        </p>
      )}
      {times.length === 0 ? (
        <Note>No cast by time for this filter.</Note>
      ) : (
        <ul className="divide-y divide-border">
          {top.rows.map((t) => (
            <li key={`${t.start}${t.kind}`} className={row}>
              <span>
                {capitalise(t.kind)}{' '}
                <span className="text-muted-foreground">{span(t.start, t.end)}</span>
              </span>
              <Share share={t.rounds_with} unit="rounds" percent compact />
            </li>
          ))}
        </ul>
      )}
      {top.toggle}
    </Block>
  )
}

export function CombosBlock({ layer, rows }: LayerProps) {
  const { row: acc } = useAccuracyRows()
  const combos = useTop(layer.combos ?? [], 5)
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
