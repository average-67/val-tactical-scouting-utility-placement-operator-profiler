import { keepPreviousData } from '@tanstack/react-query'
import { type MapRecord, Side, useHabits } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Select } from '@/components/filters/filter-panel'
import { Block, Seg } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { useChoice, usePick } from '@/hooks/use-pick'
import { useTeamList } from '@/hooks/use-teams'
import { errorOf, ok } from '@/lib/query/api'
import { SIDE_LABEL, mapTitle } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { MoneyChart } from './money-chart'
import { MoneyKind, moneyAnswer } from './money-data'

const SIDES = [
  ['', 'Both'],
  [Side.attacker, SIDE_LABEL.attacker],
  [Side.defender, SIDE_LABEL.defender],
] as const

const KINDS = [
  [MoneyKind.gear, 'Gear value'],
  [MoneyKind.left, 'Credits left'],
] as const

const OWN = 'own'

const KEEP = { query: { placeholderData: keepPreviousData, meta: { ownFade: true } } }

type MoneyBlockProps = { team: string; window?: string; maps: MapRecord[] }

export function MoneyBlock({ team, window, maps }: MoneyBlockProps) {
  const { name } = useTeamList()
  const counted = maps.filter((m) => m.detail > 0).toSorted((a, b) => b.detail - a.detail)
  const names = counted.map((m) => [m.map, mapTitle(m.map)] as const)
  const [map, setMap] = useChoice('moneyMap', [['', 'All maps'], ...names])
  const [side, setSide] = useChoice('moneySide', SIDES)
  const [kind, setKind] = useChoice('money', KINDS)
  const { pick: beside, setPick: setBeside } = usePick('moneyLeague')
  const q = useHabits(team, { window, map: map || undefined }, KEEP)
  if (counted.length === 0) return null
  const found = ok(q.data)
  const money = found?.money?.find((m) => (m.side ?? '') === side)
  const leagues = money?.leagues ?? []
  const league = (beside === OWN && leagues[1]) || leagues[0]
  const answer = money && league && moneyAnswer(money, league, kind, map)
  const err = errorOf(q.data)
  return (
    <Block
      className="mt-(--g)"
      mark="credits"
      busy={q.isPlaceholderData}
      title="Money by round"
      lead={answer?.lead}
      sub={answer?.sub}
      aside={money && <span className="xn ml-auto">{unitCount(money.maps)}</span>}
    >
      <div className="flex flex-wrap gap-2">
        <Select
          label="Map"
          any="All maps"
          value={map}
          options={counted.map((m) => ({
            value: m.map,
            label: mapTitle(m.map),
            note: unitCount(m.detail),
          }))}
          onChange={setMap}
        />
        <Seg label="Side" value={side} options={SIDES} onChange={setSide} />
        <Seg label="Show" value={kind} options={KINDS} onChange={setKind} />
        {leagues.length > 1 && (
          <Seg
            label="League"
            value={league.name ? OWN : ''}
            options={leagues.map((l) => [l.name ? OWN : '', l.name ?? 'All matches'] as const)}
            onChange={setBeside}
          />
        )}
      </div>
      {q.isPending && (
        <Skeleton role="status" aria-label="Loading" className="late-in mt-4 h-84 lg:h-72" />
      )}
      {err && <ErrorNotice code={err.code} params={err.params} />}
      {found && !money && <p className="mt-4 text-muted-foreground">No rounds to show here.</p>}
      {money && league && (
        <MoneyChart team={name(team)} money={money} league={league} kind={kind} />
      )}
    </Block>
  )
}
