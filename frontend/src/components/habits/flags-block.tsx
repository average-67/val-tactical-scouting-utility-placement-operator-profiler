import { AccuracyResult, Side, useFlags, useHabits, useOperator } from '@/api/generated'
import type { Share as ShareValue } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { flagArt, habitArt, numbers } from '@/components/habits/call-art'
import { type Call, CallCards } from '@/components/shared/cards/call-cards'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { Block } from '@/components/shared/layout/block'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { usePageSearch } from '@/hooks/data/use-teams'
import { type PageName, teamTarget } from '@/lib/nav/nav'
import { type PageSearch, searchFor } from '@/lib/nav/page-search'
import { errorOf, ok } from '@/lib/query/api'
import { flagNote, flagText, flagUnit, leagueOf, saidTwice, standsOut } from '@/lib/stats/flags'
import { habitId, habitUnit, outstanding } from '@/lib/stats/habits'
import { rankOf } from '@/lib/stats/shapes'
import { mapWithMost } from '@/lib/stats/totals'

const Pending = () => <Skeleton role="status" aria-label="Loading" className="h-260 @xl:h-103" />

type FlagsBlockProps = { team: string; window?: string; bothSides?: boolean }

type SidedCall = Call & { side: Side | null; share: ShareValue }

export function FlagsBlock({ team, window, bothSides }: FlagsBlockProps) {
  const q = useFlags(team, { window })
  const h = useHabits(team, { window })
  const op = useOperator(team, { window })
  const { habit, habitRow, row, pending } = useAccuracyRows()
  const { vs } = usePageSearch()
  const d = ok(q.data)
  const err = errorOf(q.data)
  if (q.isPending || h.isPending || op.isPending || pending) return <Pending />
  if (err) return <ErrorNotice code={err.code} params={err.params} />
  if (!d) return null
  const pageTo = (page: PageName, picked: PageSearch = {}) =>
    teamTarget(team, page, searchFor(page, { window, vs, ...picked }))
  const held = mapWithMost(ok(op.data)?.by_map, (m) => m.hold.count)
  const flags = d.flags.map((f) => ({ ...f, league: leagueOf(f, ok(op.data)) })).filter(standsOut)
  const habits = ok(h.data)?.habits ?? []
  const calls: SidedCall[] = [
    ...flags
      .filter((f) => !saidTwice(f, flags))
      .map((f) => ({
        id: `${f.kind}${f.subject}${f.side}`,
        side: f.side,
        page: f.kind.startsWith('operator')
          ? pageTo('operator')
          : pageTo('maps', { chosen: f.subject ?? undefined }),
        ...flagArt(f, held),
        title: flagText(f),
        note: flagNote(f, flags),
        ...numbers({ count: f.count, total: f.total }, flagUnit(f), f.league),
        test: <HoldsUp row={row(f.kind)} />,
      })),
    ...outstanding(habits.filter((x) => habit(x.key, x.side) === AccuracyResult.holds_up)).map(
      ({ h: x, text, note }) => ({
        id: habitId(x),
        side: x.side,
        page: pageTo('habits', { chosen: habitId(x) }),
        ...habitArt(x),
        title: text,
        note,
        ...numbers(x.rate, habitUnit(x.key), x.league),
        test: <HoldsUp row={habitRow(x.key, x.side)} />,
      }),
    ),
  ]
  if (calls.length === 0) return null
  const on = (side: Side | null) => calls.filter((c) => c.side === side)
  return (
    <Block
      mark="scope"
      title="Where do they differ from the league?"
      lead={`Only what kept coming back in later games.${bothSides ? ' Both sides.' : ''}`}
      sub="Only calls that beat a plain guess on later games. A line on the bar is the league."
    >
      <CallCards
        groups={[
          {
            name: 'Agents and maps',
            calls: on(null).toSorted((a, b) => rankOf(b.share) - rankOf(a.share)),
          },
          { name: 'On attack', calls: on(Side.attacker) },
          { name: 'On defence', calls: on(Side.defender) },
        ]}
      />
    </Block>
  )
}
