import { useState } from 'react'
import { ShareBar, Dashes } from '@/components/shared/charts/bars'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { DateText } from '@/components/shared/layout/date-text'
import { LeagueBeside } from '@/components/shared/pictures/league'
import { Flag } from '@/components/shared/pictures/player-flag'
import { Share, ShareIcon, ShareStack } from '@/components/shared/charts/share'
import { useTop } from '@/components/shared/layout/use-top'
import { WonRate } from '@/components/shared/charts/won-rate'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { flagOf } from '@/lib/game/flags'
import { cn } from '@/lib/utils'
import { MARKS, picture, ROWS, SIDES, UNIT, WHO } from '@/components/design/sample'
import { Spec, useSample, useSampleState } from '@/components/design/spec'

const COLUMNS = [
  { name: 'First', look: 'bg-(--kind-wall)' },
  { name: 'Second', look: 'bg-(--kind-stall)' },
  { name: 'Third', look: 'bg-bar' },
] as const

function Most() {
  const of = useSample()
  const few = useSampleState() === 'few'
  const amounts = ROWS.map((r) => {
    const [own, other] = [of(r.own).count, of(r.other).count]
    return { name: r.name, values: [own, other, own + other] }
  })
  const [by, setBy] = useState(0)
  const [up, setUp] = useState(false)
  const sorted = amounts.toSorted((a, b) => (up ? 1 : -1) * (a.values[by]! - b.values[by]!))
  const { rows, toggle } = useTop('design rows', sorted, 3)
  return (
    <Spec
      mark={MARKS[3]}
      title="Who has the most of it?"
      part="Table, Dashes, useTop"
      use="A colour a column, press a head to sort. A long list shows its first rows."
      needs
    >
      <Table label="Dashes under numbers">
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            {COLUMNS.map((c, i) => (
              <TableHead
                key={c.name}
                aria-sort={i === by ? (up ? 'ascending' : 'descending') : undefined}
              >
                <button
                  type="button"
                  aria-pressed={i === by}
                  onClick={() => {
                    setUp(i === by && !up)
                    setBy(i)
                  }}
                  className={cn(
                    'press cursor-pointer rounded-sm px-1 py-0.5 max-sm:min-h-11',
                    i === by && 'text-accent-text',
                  )}
                >
                  {c.name}
                  {i === by && (up ? ' ↑' : ' ↓')}
                </button>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.name}>
              <TableCell>{r.name}</TableCell>
              {COLUMNS.map((c, i) => (
                <TableCell key={c.name}>
                  <span className={cn('inline-block w-14', few && 'text-muted-foreground')}>
                    {r.values[i]}
                    <Dashes
                      part={r.values[i]! / Math.max(...amounts.map((a) => a.values[i]!))}
                      look={c.look}
                    />
                  </span>
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {toggle}
    </Spec>
  )
}

export function Tables() {
  const of = useSample()
  return (
    <Bento page="design-tables">
      <Tile id="table" span={8}>
        <Spec
          mark={MARKS[3]}
          title="How does it change by side?"
          part="Table"
          use="Three columns or more of the same measure. The first one stays when it scrolls."
        >
          <Table label="Example by side">
            <TableHeader>
              <TableRow>
                <TableHead>Pick</TableHead>
                {SIDES.map((s) => (
                  <TableHead key={s}>{s}</TableHead>
                ))}
                <TableHead>All</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ROWS.map((r) => (
                <TableRow key={r.name}>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      {picture(r.name, 28)}
                      {r.name}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Share share={of(r.own)} unit={UNIT} percent compact />
                  </TableCell>
                  <TableCell>
                    <Share share={of(r.other)} unit={UNIT} percent compact />
                  </TableCell>
                  <TableCell>
                    <Share
                      share={of([r.own[0] + r.other[0], r.own[1] + r.other[1]])}
                      unit={UNIT}
                      percent
                      compact
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Spec>
      </Tile>
      <Tile id="share" span={4}>
        <Spec
          mark={MARKS[1]}
          title="How is a number written?"
          part="Share, ShareStack, ShareBar, ShareIcon, WonRate, LeagueBeside, DateText, PlayerFlag"
          use="The percent always stands, its count is in the tooltip. Under 8 it is faded."
        >
          <div className="grid gap-3">
            <Share share={of([29, 48])} unit={UNIT} percent className="text-section" />
            <Share share={of([29, 48])} unit={UNIT} percent compact />
            <ShareBar share={of([29, 48])} league={50} />
            <Share share={{ count: 4, total: 6 }} unit={UNIT} percent />
            <ShareBar share={{ count: 4, total: 6 }} />
            <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span>
                <Share share={of([29, 48])} unit={UNIT} percent compact />
                <LeagueBeside league={50} />
              </span>
              <ShareIcon share={of([29, 48])} />
              <WonRate won={of([29, 48])} league={{ count: 210, total: 420 }} />
              <DateText date="2026-08-17" />
              <span>
                <Flag src={flagOf('dk')} name="Denmark" className="mr-1.5" />
                {WHO.player}
              </span>
            </p>
            <span className="w-fit rounded-sm bg-raised px-4 py-2">
              <ShareStack share={of([29, 48])} />
            </span>
          </div>
        </Spec>
      </Tile>
      <Tile id="most" span={12}>
        <Most />
      </Tile>
    </Bento>
  )
}
