import { keepPreviousData } from '@tanstack/react-query'
import { type MapRecord, type Money, type MoneyLeague, Side, useHabits } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Select } from '@/components/filters/select'
import { GapChart } from '@/components/shared/charts/gap-chart'
import { SideName } from '@/components/shared/pictures/icons'
import { IDLE } from '@/components/filters/filter-panel'
import { Block, Note, Seg } from '@/components/shared/layout/block'
import { withLeague } from '@/components/shared/pictures/league'
import { Skeleton } from '@/components/ui/skeleton'
import { useChoice, usePick } from '@/hooks/address/use-pick'
import { errorOf, ok } from '@/lib/query/api'
import { SIDE_LABEL, mapTitle } from '@/lib/text/format'
import { gapInThousands, inThousands, unitCount } from '@/lib/text/units'
import {
  MoneyKind,
  gapAt,
  halfOf,
  isThin,
  leagueBeside,
  moneyAnswer,
  moneyCaption,
  roundTip,
} from './money-data'

const SIDES = [
  ['', IDLE],
  [Side.attacker, SIDE_LABEL.attacker],
  [Side.defender, SIDE_LABEL.defender],
] as const

const KINDS = [
  [MoneyKind.gear, 'Gear value'],
  [MoneyKind.left, 'Credits left'],
] as const

const OWN = 'own'

const LEAST_GAP = 1_000

const KEEP = { query: { placeholderData: keepPreviousData, meta: { ownFade: true } } }

type MoneyChartProps = {
  money: Money
  league: MoneyLeague
  kind: MoneyKind
}

function MoneyChart({ money, league, kind }: MoneyChartProps) {
  return (
    <GapChart
      beside={league.name ?? undefined}
      least={LEAST_GAP}
      caption={<span className="xn">{moneyCaption(money, league, kind)}</span>}
      axis={
        <>
          Round of {halfOf(money)}
          <span className="max-sm:hidden">
            {' '}
            and their {kind === MoneyKind.gear ? 'gear value' : 'credits left'} in it
          </span>
        </>
      }
      steps={money[kind].by_round.map((amount, i) => {
        const gap = gapAt(money, league, kind, i)
        return {
          key: String(i),
          label: i + 1,
          gap,
          text: gap === null ? '' : gapInThousands(gap),
          amount: amount === null ? undefined : inThousands(amount),
          few: isThin(money, league, i),
          tip: roundTip(money, league, kind, i),
        }
      })}
    />
  )
}

type MoneyBlockProps = { team: string; window?: string; maps: MapRecord[] }

export function MoneyBlock({ team, window, maps }: MoneyBlockProps) {
  const counted = maps.filter((m) => m.detail > 0).toSorted((a, b) => b.detail - a.detail)
  const names = counted.map((m) => [m.map, mapTitle(m.map)] as const)
  const [map, setMap] = useChoice('moneyMap', [['', IDLE], ...names])
  const [side, setSide] = useChoice('moneySide', SIDES)
  const [kind, setKind] = useChoice('money', KINDS)
  const { pick: beside, setPick: setBeside } = usePick('moneyLeague')
  const q = useHabits(team, { window, map: map || undefined }, KEEP)
  if (counted.length === 0) return null
  const found = ok(q.data)
  const money = found?.money?.find((m) => (m.side ?? '') === side)
  const leagues = money?.leagues ?? []
  const league = leagueBeside(leagues, beside === OWN)
  const answer = money && league && moneyAnswer(money, league, kind, map)
  const err = errorOf(q.data)
  return (
    <Block
      mark="credits"
      busy={q.isPlaceholderData}
      title="Money by round"
      lead={answer?.lead}
      sub={withLeague(answer?.sub)}
      controls={
        <>
          <Select
            label="Map"
            value={map}
            options={counted.map((m) => ({
              value: m.map,
              label: mapTitle(m.map),
              note: unitCount(m.detail),
            }))}
            onChange={setMap}
          />
          <Seg
            label="Side"
            value={side}
            options={SIDES.map(
              ([v, both]) => [v, v ? <SideName key={v} side={v} /> : both] as const,
            )}
            onChange={setSide}
          />
          <Seg label="Show" value={kind} options={KINDS} onChange={setKind} />
          {leagues.length > 1 && (
            <Seg
              label="League"
              value={league.name ? OWN : ''}
              options={leagues.map((l) => [l.name ? OWN : '', l.name ?? IDLE] as const)}
              onChange={setBeside}
            />
          )}
        </>
      }
    >
      {q.isPending && (
        <Skeleton role="status" aria-label="Loading" className="late-in h-84 lg:h-72" />
      )}
      {err && <ErrorNotice code={err.code} params={err.params} />}
      {found && !money && <Note>No rounds to show here.</Note>}
      {money && league && <MoneyChart money={money} league={league} kind={kind} />}
    </Block>
  )
}
