import type {
  BuyKind,
  BuyRecord,
  BuyResults as BuyResultsOut,
  OverviewOut,
  Rate,
} from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { TeamTag } from '@/components/teams/team-tag'
import { loadoutBounds, matchupRate, shareTone, STRONG_SHARE, WEAK_SHARE } from '@/lib/stats/buys'
import { cn } from '@/lib/utils'

type Subject = { slug: string; tag: string }
type Cell = { key: string; rate: Rate | undefined }

const TONE = {
  strong: 'ring-1 ring-positive ring-inset [&_b]:text-positive',
  weak: 'ring-1 ring-negative ring-inset [&_b]:text-negative',
}
const VERSUS: { buy: BuyKind; label: string }[] = [
  { buy: 'eco', label: 'vs. eco' },
  { buy: 'half', label: 'vs. half' },
  { buy: 'full', label: 'vs. full' },
]

function ShareCell({ rate }: { rate: Rate | undefined }) {
  const tone = rate ? shareTone(rate) : undefined
  return (
    <td className={cn('rounded-md bg-raised py-2 text-center tabular-nums', tone && TONE[tone])}>
      {rate && rate.n > 0 ? (
        <>
          <b className="font-semibold">{rate.x}</b>
          <span className="xn">/{rate.n}</span>
        </>
      ) : (
        <span className="text-faint">–</span>
      )}
    </td>
  )
}

function Group({
  title,
  bounds,
  heads,
  team,
  opponents,
  first,
}: {
  title: string
  bounds?: string
  heads: string[]
  team: { subject: Subject; cells: Cell[] }
  opponents: Cell[]
  first: boolean
}) {
  const labelClass = cn(
    'w-14 pr-1 text-left font-normal',
    !first && 'xl:w-0 xl:overflow-hidden xl:p-0 xl:whitespace-nowrap xl:[clip-path:inset(50%)]',
  )
  return (
    <div className="min-w-0">
      <h3 className="text-label font-semibold">{title}</h3>
      <p className="h-4 text-label text-faint">{bounds}</p>
      <table className="mt-1 w-full table-fixed border-separate border-spacing-1">
        <thead className="table-footer-group">
          <tr className="text-label text-muted-foreground">
            <th className={labelClass}>
              <span className="sr-only">Team</span>
            </th>
            {heads.map((h) => (
              <th key={h} className="px-1 text-center font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className={labelClass}>
              <TeamTag tag={team.subject.tag} slug={team.subject.slug} current />
            </th>
            {team.cells.map((c) => (
              <ShareCell key={c.key} rate={c.rate} />
            ))}
          </tr>
          <tr>
            <th scope="row" className={cn(labelClass, 'text-label text-muted-foreground')}>
              Opp.
            </th>
            {opponents.map((c) => (
              <ShareCell key={c.key} rate={c.rate} />
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

export function BuyResults({
  buys,
  economy,
  subject,
}: {
  buys: BuyResultsOut
  economy: BuyRecord[]
  subject: Subject
}) {
  const chain = (view: BuyResultsOut['team']): Cell[] => [
    { key: 'pistol', rate: view.chain.pistol },
    { key: 'conversion', rate: view.chain.conversion },
    { key: 'bonus', rate: view.chain.bonus },
  ]
  const against = (view: BuyResultsOut['team'], buy: BuyKind): Cell[] =>
    VERSUS.map((v) => ({ key: v.buy, rate: matchupRate(view, buy, v.buy) }))
  const bounds = (buy: BuyKind) => loadoutBounds(economy.find((e) => e.buy === buy))
  const buyGroups: { buy: BuyKind; title: string }[] = [
    { buy: 'eco', title: 'On eco' },
    { buy: 'half', title: 'On half buy' },
    { buy: 'full', title: 'On full buy' },
  ]
  return (
    <>
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
        <Group
          first
          title="Pistol ► Conv. ► Bonus"
          bounds="first round of each half"
          heads={['Pistol', 'Conv.', 'Bonus']}
          team={{ subject, cells: chain(buys.team) }}
          opponents={chain(buys.opponents)}
        />
        {buyGroups.map((g) => (
          <Group
            key={g.buy}
            first={false}
            title={g.title}
            bounds={bounds(g.buy)}
            heads={VERSUS.map((v) => v.label)}
            team={{ subject, cells: against(buys.team, g.buy) }}
            opponents={against(buys.opponents, g.buy)}
          />
        ))}
      </div>
      <p className="mt-4 text-label text-faint">
        Conv.: the next round won after a pistol win. Bonus: the round after that, won after a
        converted pistol. Green marks {STRONG_SHARE}% or more and red {WEAK_SHARE}% or less, over 8
        or more rounds.
      </p>
      <p className="mt-1 text-label text-faint">
        Overtime rounds are left out: in overtime every player resets to 5,000 credits.
      </p>
    </>
  )
}

export function BuyResultsBlock({ o, subject }: { o: OverviewOut; subject?: Subject }) {
  if (!o.buys || !subject) return null
  return (
    <Block
      fresh
      className="mt-4"
      title="Round results by buy"
      sub="Rounds won by what each team spent at the end of the buy phase, against the same rounds seen from the opponents' side"
    >
      <BuyResults buys={o.buys} economy={o.economy} subject={subject} />
    </Block>
  )
}
