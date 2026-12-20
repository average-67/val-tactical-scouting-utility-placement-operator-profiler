import type { BuyRecord, BuyResults as BuyResultsOut, OverviewOut, Share } from '@/api/generated'
import { BuyKind } from '@/api/generated'
import { Hint } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { TeamTag } from '@/components/teams/team-tag'
import { loadoutBounds, matchupRate } from '@/lib/stats/buys'
import { cn } from '@/lib/utils'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

type Subject = { slug: string; tag: string }
type Cell = { key: string; share: Share | undefined }

const VERSUS: { buy: BuyKind; label: string }[] = [
  { buy: BuyKind.eco, label: 'vs. eco' },
  { buy: BuyKind.half, label: 'vs. half' },
  { buy: BuyKind.full, label: 'vs. full' },
]

type ShareCellProps = { share: Share | undefined }

function ShareCell({ share }: ShareCellProps) {
  return (
    <TableCell className="rounded-md bg-raised py-2 text-center tabular-nums">
      {share && share.total > 0 ? (
        <>
          <b className="font-semibold">{share.count}</b>
          <span className="xn">/{share.total}</span>
        </>
      ) : (
        <span className="text-faint">–</span>
      )}
    </TableCell>
  )
}

type GroupProps = {
  title: string
  bounds?: string
  heads: string[]
  team: { subject: Subject; cells: Cell[] }
  opponents: Cell[]
  first: boolean
}

function Group({ title, bounds, heads, team, opponents, first }: GroupProps) {
  const labelClass = cn(
    'w-14 py-0 pr-1 text-left font-normal',
    !first && 'xl:w-0 xl:overflow-hidden xl:p-0 xl:whitespace-nowrap xl:[clip-path:inset(50%)]',
  )
  return (
    <div className="min-w-0">
      <h3 className="text-label font-semibold">
        {bounds ? (
          <Hint side="right" tip={bounds}>
            {title}
          </Hint>
        ) : (
          title
        )}
      </h3>
      <Table className="mt-1 table-fixed border-separate border-spacing-1">
        <TableHeader className="table-footer-group">
          <TableRow className="border-0">
            <TableHead className={labelClass}>
              <span className="sr-only">Team</span>
            </TableHead>
            {heads.map((h) => (
              <TableHead key={h} className="px-1 py-0 text-center font-normal">
                {h}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow className="border-0">
            <TableHead scope="row" className={labelClass}>
              <TeamTag tag={team.subject.tag} slug={team.subject.slug} current />
            </TableHead>
            {team.cells.map((c) => (
              <ShareCell key={c.key} share={c.share} />
            ))}
          </TableRow>
          <TableRow className="border-0">
            <TableHead scope="row" className={cn(labelClass, 'text-label text-muted-foreground')}>
              Opp.
            </TableHead>
            {opponents.map((c) => (
              <ShareCell key={c.key} share={c.share} />
            ))}
          </TableRow>
        </TableBody>
      </Table>
    </div>
  )
}

type BuyResultsProps = {
  buys: BuyResultsOut
  economy: BuyRecord[]
  subject: Subject
}

function BuyResults({ buys, economy, subject }: BuyResultsProps) {
  const chain = (view: BuyResultsOut['team']): Cell[] => [
    { key: BuyKind.pistol, share: view.chain.pistol },
    { key: 'conversion', share: view.chain.conversion },
    { key: 'bonus', share: view.chain.bonus },
  ]
  const against = (view: BuyResultsOut['team'], buy: BuyKind): Cell[] =>
    VERSUS.map((v) => ({ key: v.buy, share: matchupRate(view, buy, v.buy) }))
  const bounds = (buy: BuyKind) => {
    const b = loadoutBounds(economy.find((e) => e.buy === buy))
    return b && `Loadout ${b}`
  }
  const buyGroups: { buy: BuyKind; title: string }[] = [
    { buy: BuyKind.eco, title: 'On eco' },
    { buy: BuyKind.half, title: 'On half buy' },
    { buy: BuyKind.full, title: 'On full buy' },
  ]
  return (
    <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
      <Group
        first
        title="Pistol ► Conv. ► Bonus"
        bounds="First round of each half"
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
  )
}

type BuyResultsBlockProps = { o: OverviewOut; subject?: Subject }

export function BuyResultsBlock({ o, subject }: BuyResultsBlockProps) {
  if (!o.buys || !subject) return null
  return (
    <Block
      className="mt-4"
      title="Round results by buy"
      sub="Rounds won by what each team spent at the end of the buy phase, against the same rounds seen from the opponents' side. Conv.: the next round won after a pistol win. Bonus: the round after that, won after a converted pistol. Overtime rounds are left out: in overtime every player resets to 5,000 credits."
    >
      <BuyResults buys={o.buys} economy={o.economy} subject={subject} />
    </Block>
  )
}
