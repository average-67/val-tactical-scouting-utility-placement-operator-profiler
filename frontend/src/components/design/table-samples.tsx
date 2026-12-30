import { useState } from 'react'
import { ShareBar, Dashes } from '@/components/shared/bars'
import { Bento, Tile } from '@/components/shared/bento'
import { DateText } from '@/components/shared/date-text'
import { Tip } from '@/components/shared/hint'
import { LeagueBeside } from '@/components/shared/league'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share, ShareIcon, ShareStack } from '@/components/shared/share'
import { useTop } from '@/components/shared/use-top'
import { WonRate } from '@/components/shared/won-rate'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { MARKS, picture, ROWS, SIDES, UNIT, WHO } from './sample'
import { Spec, useSample } from './spec'

const COLUMNS = [
  { name: 'First', look: 'bg-(--kind-wall)' },
  { name: 'Second', look: 'bg-(--kind-stall)' },
  { name: 'Third', look: 'bg-bar' },
] as const

const AMOUNTS = ROWS.map((r) => ({
  name: r.name,
  values: [r.own[0], r.other[0], r.own[0] + r.other[0]],
}))

function Most() {
  const [by, setBy] = useState(0)
  const [up, setUp] = useState(false)
  const sorted = AMOUNTS.toSorted((a, b) => (up ? 1 : -1) * (a.values[by]! - b.values[by]!))
  const { rows, toggle } = useTop('design rows', sorted, 3)
  return (
    <Spec
      mark={MARKS[3]}
      title="Who has the most of it?"
      part="Table, Dashes, useTop"
      use="A colour a column, press a head to sort. A long list shows its first rows."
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
                  <span className="inline-block w-14">
                    {r.values[i]}
                    <Dashes
                      part={r.values[i]! / Math.max(...AMOUNTS.map((a) => a.values[i]!))}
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

/** Tables, and numbers inside text. */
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
                <PlayerFlag handle={WHO.player} />
                <Tip tip="A player without a known country has no flag">
                  <span tabIndex={0}>{WHO.player}</span>
                </Tip>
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
