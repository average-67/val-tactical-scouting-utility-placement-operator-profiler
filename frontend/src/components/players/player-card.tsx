import type { ReactNode } from 'react'
import type { GunPick } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Tip } from '@/components/shared/hint'
import { HoldsUp } from '@/components/shared/holds-up'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { RoleIcon, WeaponImage } from '@/components/shared/icons'
import { MapImage } from '@/components/shared/map-image'
import { PlayerFlag, PlayerRegion } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { Card } from '@/components/ui/card'
import { hasWeaponImage, portrait, ROLE_NAME, roleOf } from '@/lib/game/val-assets'
import { percentOf, solid } from '@/lib/stats/shapes'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'
import { bestWorst, detailMaps, gunsOf, kdText, perMap, perRound, strongSide } from './fights-data'
import type { Fought, Style } from './fights-data'

const KIND_WORD: Record<string, string> = {
  rifle: 'rifle rounds',
  pistol: 'pistol rounds',
  sniper: 'rounds',
}

function Stat({ label, value, sub }: { label: string; value: ReactNode; sub: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-caption text-muted-foreground">{label}</div>
      <div className="text-section font-semibold tabular-nums">{value}</div>
      <div className="text-caption text-faint">{sub}</div>
    </div>
  )
}

function Gun({ g }: { g: GunPick }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="flex w-16 shrink-0 justify-center">
        {hasWeaponImage(g.weapon) ? (
          <WeaponImage weapon={g.weapon} width={56} />
        ) : (
          <span className="text-caption text-muted-foreground">{capitalise(g.weapon)}</span>
        )}
      </span>
      <span className="w-16 font-medium">{capitalise(g.weapon)}</span>
      <Share share={g.rounds} unit={KIND_WORD[g.kind] ?? 'rounds'} percent />
    </li>
  )
}

type LineProps = { label: string; tip?: string; children: ReactNode }

function Line({ label, tip, children }: LineProps) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-2 max-sm:grid-cols-1 max-sm:gap-0.5">
      <dt className="text-muted-foreground">
        {tip ? (
          <Tip tip={tip}>
            <span tabIndex={0} className="underline decoration-dotted underline-offset-4">
              {label}
            </span>
          </Tip>
        ) : (
          label
        )}
      </dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  )
}

type PlayerCardProps = { p: Fought; styles: Style[]; map?: string }

export function PlayerCard({ p, styles, map }: PlayerCardProps) {
  const { row } = useAccuracyRows()
  const f = p.fights
  const main = p.agents[0]?.agent
  const role = main ? roleOf(main) : undefined
  const side = strongSide(p)
  const sides = p.sides.map((s) => `K/D ${kdText(s.fights)} on ${sideWord(s.side)}`)
  const { best, worst } = bestWorst(p.maps)
  const gun = gunsOf(p, 'rifle')[0]
  return (
    <Card asChild className="min-w-0 p-(--g)">
      <section
        aria-label={p.name}
        className="grid gap-x-10 gap-y-5 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)]"
      >
        {main && (
          <img
            src={portrait(main)}
            alt=""
            className="h-64 w-48 self-end object-cover max-lg:hidden"
          />
        )}
        <div className="min-w-0">
          <header className="flex items-start gap-3">
            {main && <AgentIcon name={main} size={44} className="lg:hidden" />}
            <div className="min-w-0 flex-1">
              <h3 className="flex items-center gap-1 text-section font-semibold">
                <PlayerFlag handle={p.name} />
                {p.name}
                <PlayerRegion handle={p.name} />
              </h3>
              <p className="flex items-center gap-1.5 text-caption text-muted-foreground">
                {main && <RoleIcon agent={main} size={14} />}
                {role ? ROLE_NAME[role] : 'No main role'} ·{' '}
                <Share share={p.played} unit="maps" compact /> maps
              </p>
            </div>
          </header>
          {styles.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {styles.map((s) => (
                <li key={s.key}>
                  <Tip tip={s.why}>
                    <span
                      tabIndex={0}
                      className="inline-block rounded-sm bg-secondary px-2 py-0.5 text-caption font-medium"
                    >
                      {s.label}
                    </span>
                  </Tip>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 grid grid-cols-3 gap-3 border-t pt-3">
            <Stat
              label="Kills per death"
              value={kdText(f)}
              sub={`${perMap(f, detailMaps(p)).slice(0, 2).join(' kills and ')} deaths a map`}
            />
            <Stat label="Damage a round" value={perRound(f)} sub={`${f.rounds} rounds`} />
            <Stat
              label="KAST"
              value={solid(f.kast) ? `${percentOf(f.kast)}%` : '—'}
              sub={`${f.kast.count} of ${f.kast.total} rounds`}
            />
          </div>
          {gun && (
            <ul className="mt-4 border-t pt-3">
              <Gun g={gun} />
            </ul>
          )}
        </div>
        <div className="min-w-0">
          <ul className="space-y-1.5">
            {p.agents.slice(0, 3).map((a) => (
              <li key={a.agent} className="flex flex-wrap items-center gap-x-2.5">
                <AgentIcon name={a.agent} size={26} />
                <span className="w-20 font-medium">{capitalise(a.agent)}</span>
                <Share share={a.games} unit="maps" percent />
                {a.won && (
                  <span className="ml-auto text-caption text-muted-foreground tabular-nums max-sm:ml-9 max-sm:basis-full">
                    won <Share share={a.won} unit="maps" percent compact />
                    {a.fights && ` · K/D ${kdText(a.fights)}`}
                  </span>
                )}
              </li>
            ))}
          </ul>
          {map && (
            <HoldsUp row={row('agent_pool_last20_on_map')} unit="picks" label="First agent" />
          )}
          <dl className="mt-4 space-y-1.5 border-t pt-3">
            {side && (
              <Line label="Stronger side">
                <span className="font-medium">{capitalise(sideWord(side))}</span>
                <span className="block text-caption text-muted-foreground">{sides.join(', ')}</span>
              </Line>
            )}
            {best && worst && (
              <Line label="Best map">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <MapImage map={best.map} width={40} height={18} />
                  <span className="font-medium">{mapTitle(best.map)}</span>
                  <span className="text-muted-foreground">
                    K/D {kdText(best.fights)}, won{' '}
                    <Share share={best.won} unit="maps" percent compact />
                  </span>
                </span>
              </Line>
            )}
            {best && worst && (
              <Line label="Hardest map">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <MapImage map={worst.map} width={40} height={18} />
                  <span className="font-medium">{mapTitle(worst.map)}</span>
                  <span className="text-muted-foreground">
                    K/D {kdText(worst.fights)}, won{' '}
                    <Share share={worst.won} unit="maps" percent compact />
                  </span>
                </span>
              </Line>
            )}
            {p.lurks && p.lurks.rounds.count > 0 && (
              <Line
                label="Plays alone"
                tip="Attack rounds they stood 30 m or more from the other attackers 20, 40 or 60 s in"
              >
                <Share share={p.lurks.rounds} unit="attack rounds" percent />
                {p.lurks.callout && p.lurks.map && (
                  <span className="text-muted-foreground">
                    , most at {p.lurks.callout} on {mapTitle(p.lurks.map)}
                  </span>
                )}
              </Line>
            )}
          </dl>
        </div>
      </section>
    </Card>
  )
}
