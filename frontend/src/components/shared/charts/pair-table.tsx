import { tipOn } from '@/lib/app/tips/tips'
import { cellCard, type HalfTips } from '@/lib/stats/tip-cards'
import { Table } from '@/components/ui/table'
import { type ReactNode, useState } from 'react'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { GoLink } from '@/components/shared/layout/go'
import {
  Counts,
  NAME_CELL as NAME_LOOK,
  type Pair,
  useBeside,
} from '@/components/shared/charts/pair-counts'
import type { Go } from '@/lib/nav/go'
import { cn } from '@/lib/utils'

export type PairPlayer = { name: string; agent?: string; link?: Go; former?: boolean }

type PairTableProps = {
  caption: string
  corner: [left: ReactNode, top: ReactNode]
  rows: PairPlayer[]
  cols: PairPlayer[]
  pairOf: (row: string, col: string) => (Pair & { tips: HalfTips }) | undefined
}

type Lit = { row?: string; col?: string }

const MOST_COLS_BESIDE = 5

export const NAME_CELL = `${NAME_LOOK} @3xl:w-48`

export const NO_DATA = 'No data yet'

export function PairTable({ caption, corner, rows, cols, pairOf }: PairTableProps) {
  const beside = useBeside() && cols.length <= MOST_COLS_BESIDE
  const [lit, setLit] = useState<Lit>({})
  const light = (at: Lit) => ({
    onPointerEnter: () => setLit(at),
    onPointerLeave: () => setLit({}),
  })
  return (
    <Table>
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <td
            className={cn(
              NAME_CELL,
              'bg-[linear-gradient(61deg,transparent_50%,var(--raised)_50%)] font-normal',
            )}
          >
            <Dot className="top-3 left-1/4 bg-chart-1" />
            <Dot className="top-3 left-3/4 bg-chart-2" />
            <span className="-mx-3 grid grid-cols-2 place-items-center gap-2 px-2">
              <span>{corner[0]}</span>
              <span>{corner[1]}</span>
            </span>
          </td>
          {cols.map((c) => (
            <th key={c.name} scope="col" className="px-2" {...light({ col: c.name })}>
              <span className="flex flex-col items-center gap-2">
                <Face {...c} />
                <GoLink go={c.link}>{c.name}</GoLink>
                {c.former && <FormerNote />}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.name}>
            <th scope="row" className={cn(NAME_CELL, 'border-t')} {...light({ row: r.name })}>
              <NameTag {...r}>
                <span className="grid">
                  <GoLink go={r.link}>{r.name}</GoLink>
                  {r.former && <FormerNote />}
                </span>
              </NameTag>
            </th>
            {cols.map((c) => {
              const pair = pairOf(r.name, c.name)
              const empty = !pair && r.name !== c.name
              const tips = beside ? undefined : pair?.tips
              return (
                <td
                  key={c.name}
                  tabIndex={pair || empty ? 0 : undefined}
                  {...tipOn(empty ? NO_DATA : tips && cellCard(tips))}
                  data-lit={(beside && (lit.row === r.name || lit.col === c.name)) || undefined}
                  className="group/pair relative h-14 min-w-36 border-t px-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-lit:bg-foreground/5 @md:min-w-0"
                >
                  {pair && <Counts {...pair} tips={tips} beside={beside} />}
                  {empty && <NoCounts />}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </Table>
  )
}

const EMPTY_BOX =
  'grid h-cell-sm min-w-8 place-items-center rounded-xs bg-track text-section before:invisible before:content-["0"] @3xl:min-w-11'

const NoCounts = () => (
  <>
    <span aria-hidden className="inline-flex items-center gap-1 @3xl:gap-1.5">
      <span className={EMPTY_BOX} />
      <span className="text-faint">×</span>
      <span className={EMPTY_BOX} />
    </span>
    <span className="sr-only">{NO_DATA}</span>
  </>
)

type FormerNoteProps = { children?: ReactNode }

export const FormerNote = ({ children = 'former' }: FormerNoteProps) => (
  <span className="text-center text-caption font-normal text-muted-foreground">{children}</span>
)

type DotProps = { className: string }

const Dot = ({ className }: DotProps) => (
  <span
    aria-hidden
    className={cn('absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full', className)}
  />
)

export const Face = ({ name, agent }: PairPlayer) => (
  <AgentIcon name={agent ?? name} player={name} size={32} />
)

type NameTagProps = PairPlayer & { children?: ReactNode }

export const NameTag = ({ name, agent, children = name }: NameTagProps) => (
  <span className="flex items-center gap-2 @md:gap-3">
    <Face name={name} agent={agent} />
    {children}
  </span>
)
