import type { OverviewOut, Share } from '@/api/generated'
import { BuyKind } from '@/api/generated'
import { Hint } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { TeamTag } from '@/components/teams/team-tag'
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
  first: boolean
}

function Group({ title, bounds, heads, team, first }: GroupProps) {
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
        </TableBody>
      </Table>
    </div>
  )
}

type BuyResultsBlockProps = { o: OverviewOut; subject?: Subject }

export function BuyResultsBlock({ o, subject }: BuyResultsBlockProps) {
  if (!subject) return null
  return (
    <Block
      className="mt-4"
      title="Pistol rounds and what follows"
      sub="Conv.: the next round won after a pistol win. Bonus: the round after that, won after a converted pistol. Overtime rounds are left out: in overtime every player resets to 5,000 credits."
    >
      <Group
        first
        title="Pistol ► Conv. ► Bonus"
        bounds="First round of each half"
        heads={['Pistol', 'Conv.', 'Bonus']}
        team={{
          subject,
          cells: [
            { key: BuyKind.pistol, share: o.pistol.pistol },
            { key: 'conversion', share: o.pistol.conversion },
            { key: 'bonus', share: o.pistol.bonus },
          ],
        }}
      />
    </Block>
  )
}
