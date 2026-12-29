import { Table } from '@/components/ui/table'
import { type ReactNode, useState } from 'react'
import type { Share } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { GoLink } from '@/components/shared/go'
import { PlayerFlag } from '@/components/shared/player-flag'
import { useMedia } from '@/hooks/use-media'
import { useAccess } from '@/lib/app/theme'
import type { Go } from '@/lib/nav/go'
import { isSmall, percentText } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

export type PairPlayer = { name: string; agent?: string; link?: Go }
export type Pair = { left: Share; right: Share }

type PairTableProps = {
  caption: string
  corner: [left: ReactNode, top: ReactNode]
  rows: PairPlayer[]
  cols: PairPlayer[]
  pairOf: (row: string, col: string) => (Pair & { tip: string }) | undefined
  linkOf?: (player: string) => Go
}

type Lit = { row?: string; col?: string }

const ROOM_BESIDE = '(min-width: 1536px) and (hover: hover)'
const MOST_COLS_BESIDE = 5

export const NAME_CELL =
  'sticky left-0 z-10 border-r bg-[color-mix(in_oklab,var(--raised)_50%,var(--card))] px-3 font-semibold @3xl:w-48'

export function PairTable({ caption, corner, rows, cols, pairOf, linkOf }: PairTableProps) {
  const roomy = useMedia(ROOM_BESIDE)
  const normalText = useAccess((a) => a.size === 'normal')
  const beside = roomy && normalText && cols.length <= MOST_COLS_BESIDE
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
                <GoLink go={c.link ?? linkOf?.(c.name)}>{c.name}</GoLink>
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
                <GoLink go={r.link ?? linkOf?.(r.name)}>{r.name}</GoLink>
              </NameTag>
            </th>
            {cols.map((c) => {
              const pair = pairOf(r.name, c.name)
              return (
                <td
                  key={c.name}
                  tabIndex={pair && 0}
                  data-tip={beside ? undefined : pair?.tip}
                  data-lit={(beside && (lit.row === r.name || lit.col === c.name)) || undefined}
                  className={cn(
                    'group/pair h-14 min-w-36 border-t px-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-lit:bg-foreground/5 @md:min-w-0',
                    pair && 'hover:bg-foreground/5',
                  )}
                >
                  {pair ? (
                    <Counts {...pair} beside={beside} />
                  ) : (
                    r.name !== c.name && <span className="text-faint">—</span>
                  )}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </Table>
  )
}

type DotProps = { className: string }

export const Dot = ({ className }: DotProps) => (
  <span
    aria-hidden
    className={cn('absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full', className)}
  />
)

export const Face = ({ name, agent }: PairPlayer) => (
  <span className="relative shrink-0">
    <AgentIcon name={agent ?? name} size={32} className="block rounded-full" />
    <PlayerFlag handle={name} className="absolute -top-0.5 left-5" />
  </span>
)

type NameTagProps = PairPlayer & { children?: ReactNode }

export const NameTag = ({ name, agent, children = name }: NameTagProps) => (
  <span className="flex items-center gap-2 @md:gap-3">
    <Face name={name} agent={agent} />
    {children}
  </span>
)

type GapProps = { n: number }

export const Gap = ({ n }: GapProps) => (
  <span className={cn('font-semibold', n > 0 && 'text-positive', n < 0 && 'text-negative')}>
    {n > 0 && '+'}
    {n.toLocaleString('en')}
  </span>
)

const LOOK = {
  left: {
    won: 'bg-[color-mix(in_oklab,var(--chart-1)_40%,var(--track))]',
    few: 'bg-[color-mix(in_oklab,var(--chart-1)_20%,var(--track))]',
    beside: 'right-full mr-1 items-end',
  },
  right: {
    won: 'bg-[color-mix(in_oklab,var(--chart-2)_40%,var(--track))]',
    few: 'bg-[color-mix(in_oklab,var(--chart-2)_20%,var(--track))]',
    beside: 'left-full ml-1 items-start',
  },
} as const

const isLong = (s: Share) => s.total >= 1000

type CountsProps = Pair & { beside: boolean }

const Counts = ({ left, right, beside }: CountsProps) => (
  <span className="inline-flex items-center gap-1 @3xl:gap-1.5">
    <Count share={left} gap={left.count - right.count} side="left" beside={beside} />
    <span className="text-faint">×</span>
    <Count share={right} gap={right.count - left.count} side="right" beside={beside} />
  </span>
)

type CountProps = { share: Share; gap: number; side: keyof typeof LOOK; beside: boolean }

const Count = ({ share, gap, side, beside }: CountProps) => (
  <span
    className={cn(
      'relative grid h-cell-sm min-w-8 place-items-center rounded-xs bg-track px-1 text-section font-medium text-muted-foreground tabular-nums @3xl:min-w-11',
      gap > 0 && ['text-foreground', isSmall(share) ? LOOK[side].few : LOOK[side].won],
    )}
  >
    {share.count.toLocaleString('en')}
    {beside && (
      <span
        className={cn(
          'invisible absolute top-1/2 flex -translate-y-1/2 flex-col text-label leading-4 group-hover/pair:visible group-focus-visible/pair:visible',
          isLong(share)
            ? 'min-[1700px]:group-data-lit/pair:visible'
            : 'group-data-lit/pair:visible',
          LOOK[side].beside,
        )}
      >
        {!isLong(share) && <Gap n={gap} />}
        {!isSmall(share) && (
          <span className="font-normal text-muted-foreground">{percentText(share)}</span>
        )}
      </span>
    )}
  </span>
)
