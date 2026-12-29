import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Side } from '@/api/generated'
import type { OperatorOut, Share as ShareValue, TierHold } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Hint } from '@/components/shared/hint'
import { HoldsUp } from '@/components/shared/holds-up'
import { SideDot } from '@/components/shared/icons'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { isSmall, live, pct, percentOf, percentText } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { SIDE_LABEL, capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { TIER_LABEL, holderOrder, topTicked } from './operator-data'
import { HolderChain, TierImage } from './operator-visuals'

const TIER_ROW =
  'grid grid-cols-[calc(var(--label)*var(--fs,1))_minmax(0,1fr)_calc(3rem*var(--fs,1))] gap-x-3 [--label:4rem] @md:[--label:8.5rem]'
const SIDE_FILL = [
  [Side.attacker, 'bg-side-1'],
  [Side.defender, 'bg-side-2'],
] as const
const LABEL_FITS = 50

export function TiersBlock({ o }: { o: OperatorOut }) {
  const tiers = o.tiers ?? []
  if (tiers.length === 0) return null
  return (
    <Block
      mark="credits"
      title="What do they buy?"
      lead="Bars: how often at least one player had a gun of this class after the buy."
      sub="On the right: how many of those rounds they won, both sides together. Hover or tap a row for the counts."
    >
      <p className={cn(TIER_ROW, 'mb-2 items-end text-label text-muted-foreground')}>
        <span className="col-start-2 flex flex-wrap gap-x-3">
          {SIDE_FILL.map(([side]) => (
            <span key={side} className="flex items-center gap-1.5">
              <SideDot side={side} />
              {SIDE_LABEL[side]}
            </span>
          ))}
        </span>
        <span className="justify-self-end text-right @md:whitespace-nowrap">Rounds won</span>
      </p>
      <ul className="grid gap-3">
        {tiers.map((t) => (
          <li key={t.tier}>
            <TierRow t={t} />
          </li>
        ))}
      </ul>
    </Block>
  )
}

function TierRow({ t }: { t: TierHold }) {
  const name = TIER_LABEL[t.tier] ?? capitalise(t.tier)
  return (
    <Hint
      wide
      tip={tip(
        name,
        ...SIDE_FILL.map(
          ([side]) => `${SIDE_LABEL[side]}: ${gamesLine(t.by_side[side], 'rounds')}`,
        ),
        `Both sides: ${gamesLine(t.held, 'rounds')}`,
        againstLine(t.held, t.league_held, 'the league', 'rounds'),
        `Won: ${gamesLine(t.won, 'rounds')}`,
      )}
    >
      <span className={cn(TIER_ROW, 'items-center')}>
        <span className="flex flex-col gap-x-2 font-medium @md:flex-row @md:items-center">
          <TierImage tier={t.tier} width={60} height={24} />
          {name}
        </span>
        <span className="flex h-[calc(2.5rem*var(--fs,1))]">
          <span className="flex flex-1 flex-col gap-0.5 transition-[margin] duration-(--dur) ease-(--ease) hover:-my-[3px]">
            {SIDE_FILL.map(([side, fill]) => (
              <SideBar key={side} share={t.by_side[side]} fill={fill} />
            ))}
          </span>
        </span>
        <span
          className={cn(
            'text-right tabular-nums',
            isSmall(t.won) ? 'text-muted-foreground' : 'text-section font-semibold',
          )}
        >
          {shortShare(t.won)}
        </span>
      </span>
    </Hint>
  )
}

const shortShare = (s: ShareValue) => {
  if (live(s) && isSmall(s)) return `${s.count}/${s.total}`
  return s.count > 0 && percentOf(s) === 0 ? '<1%' : percentText(s)
}

type SideBarProps = { share: ShareValue; fill: string }

function SideBar({ share, fill }: SideBarProps) {
  const inside = pct(share) >= LABEL_FITS
  const label = <span className="pl-2">{shortShare(share)}</span>
  return (
    <span className="flex flex-1 items-center bg-raised text-label font-medium whitespace-nowrap tabular-nums">
      <span
        className={cn(
          'bar-fill flex items-center self-stretch text-primary-foreground',
          isSmall(share) ? 'bg-muted-foreground/50' : fill,
        )}
        style={{ width: `${pct(share)}%` }}
      >
        {inside && label}
      </span>
      {!inside && label}
    </span>
  )
}

type AgentSelectProps = { o: OperatorOut; gun: string }

export function AgentSelectBlock({ o, gun }: AgentSelectProps) {
  const { row } = useAccuracyRows()
  const [ticked, setTicked] = useState<string[]>([])
  const ranks = o.holder_agents ?? []
  const last = (o.last_holder ?? []).filter((h) => h.maps.count > 1)
  if (ranks.length === 0 && last.length === 0) return null
  const pick = topTicked(ranks, ticked)
  const toggle = (a: string) =>
    setTicked((t) => (t.includes(a) ? t.filter((x) => x !== a) : t.length < 5 ? [...t, a] : t))
  return (
    <Block
      mark="scope"
      title={`Who will hold the ${gun}?`}
      aside={<HoldsUp row={row('operator_holder_at_agent_select')} unit="maps" />}
      sub="By the league's rounds per map with each agent. The list under it is who held it on each agent last."
      lead="Tap the 5 agents they picked."
    >
      <div role="group" aria-label="Lineup agents" className="flex flex-wrap gap-1">
        {ranks.map((r) => (
          <button
            key={r.agent}
            type="button"
            aria-pressed={ticked.includes(r.agent)}
            onClick={() => toggle(r.agent)}
            className={cn(
              'press flex items-center gap-1 rounded-md px-2 py-1 text-label pointer-coarse:min-h-10',
              ticked.includes(r.agent) ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            <AgentIcon name={capitalise(r.agent)} size={18} /> {capitalise(r.agent)}
          </button>
        ))}
        <span className="self-center px-1 text-label text-muted-foreground">
          {ticked.length} of 5 picked
        </span>
      </div>
      {pick && (
        <p className="mt-3">
          The player on {capitalise(pick.agent)} holds it most ({pick.rounds} league rounds in{' '}
          {pick.maps} maps).
        </p>
      )}
      {pick && <HolderChain agents={holderOrder(ranks, ticked)} />}
      {last.length > 0 && (
        <h3 className="mt-5 text-label text-muted-foreground">Who had it last on each agent</h3>
      )}
      {last.length > 0 && (
        <ul className="mt-2 grid gap-1">
          {last.map((h) => (
            <li
              key={h.agent}
              data-tip={tip(
                `${h.player ?? 'No handle'} had it last on ${capitalise(h.agent)}`,
                `${capitalise(h.agent)} held it in ${gamesLine(h.maps, 'maps')}`,
                h.last_map_holder && `Also on their latest map with the ${gun}`,
              )}
              className="row-live flex items-center gap-2 rounded-sm px-1.5 py-1"
            >
              <AgentIcon name={capitalise(h.agent)} size={24} />
              <ArrowRight aria-hidden className="size-3.5 text-faint" />
              <span className="font-medium">{h.player ?? 'No handle'}</span>
              {h.last_map_holder && (
                <span className="rounded-sm bg-tone/14 px-1.5 text-caption text-tone">
                  latest map
                </span>
              )}
              <Share share={h.maps} unit="maps" className="ml-auto" />
            </li>
          ))}
        </ul>
      )}
    </Block>
  )
}
