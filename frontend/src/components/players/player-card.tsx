import { Link } from '@tanstack/react-router'
import { ChevronRight, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import type { GunPick } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Hint, Tip } from '@/components/shared/hint'
import { HoldsUp } from '@/components/shared/holds-up'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'
import { RoleIcon, WeaponImage } from '@/components/shared/icons'
import { PlayerFlag, PlayerRegion } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { Figure } from '@/components/shared/stat'
import { Card } from '@/components/ui/card'
import { hasWeaponImage, portrait, ROLE_NAME, roleOf } from '@/lib/game/val-assets'
import { teamTarget } from '@/lib/nav/nav'
import { countText, fraction, isSmall, percentText } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import { gunsOf, kdText, perRound, snipersOf, specialPistols } from './fights-data'
import type { Fought, Style } from './fights-data'
import { AgentsTable, HabitsTable, Rounds, SidesLine } from './player-tables'

const KIND_WORD: Record<string, string> = {
  rifle: 'rifle rounds',
  pistol: 'pistol rounds',
  sniper: 'sniper rounds',
}

type StatProps = { label: string; value: ReactNode; sample?: ReactNode; tip: string }

const Stat = ({ label, value, sample, tip }: StatProps) => (
  <div className="min-w-0">
    <Hint tip={tip} plain>
      <span className="block">
        <Figure sm value={value} sample={sample} />
        <span className="mt-1.5 flex items-center gap-1 text-label text-muted-foreground">
          {label}
          <Info aria-hidden className="size-3 shrink-0 text-faint" />
        </span>
      </span>
    </Hint>
  </div>
)

type GunProps = { g: GunPick; player: string; map?: string }

function Gun({ g, player, map }: GunProps) {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  return (
    <li>
      <Link
        {...teamTarget(team, 'operator', {
          window,
          map,
          all: map ? undefined : true,
          weapon: g.weapon,
          player,
        })}
        className="-mx-1 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-sm p-1 hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring max-md:min-h-11"
      >
        <span className="flex w-16 shrink-0 justify-center">
          {hasWeaponImage(g.weapon) ? (
            <WeaponImage weapon={g.weapon} width={56} />
          ) : (
            <span className="text-caption text-muted-foreground">{capitalise(g.weapon)}</span>
          )}
        </span>
        <span className="w-16 font-medium">{capitalise(g.weapon)}</span>
        <Rounds share={g.rounds} unit={KIND_WORD[g.kind] ?? 'rounds'} />
        <ChevronRight aria-hidden className="ml-auto size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  )
}

type PlayerCardProps = { p: Fought; styles: Style[]; map?: string }

export function PlayerCard({ p, styles, map }: PlayerCardProps) {
  const { row } = useAccuracyRows()
  const f = p.fights
  const main = p.agents[0]?.agent
  const xOfKast = fraction(f.kast)
  const rounds = `${countText(f.rounds)} rounds`
  const role = main ? roleOf(main) : undefined
  const guns = [
    ...gunsOf(p, 'rifle').slice(0, 1),
    ...(styles.some((s) => s.key === 'sniper') ? snipersOf(p) : []),
    ...specialPistols(p),
  ]
  return (
    <Card asChild className="min-w-0 p-(--g)">
      <section
        aria-label={p.name}
        className="grid gap-x-10 gap-y-5 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.4fr)]"
      >
        {main && (
          <img
            src={portrait(main)}
            alt=""
            className="h-77.5 w-58 self-end object-cover max-lg:hidden"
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
                <span>
                  {role ? ROLE_NAME[role] : 'No main role'}. Played{' '}
                  <Share share={p.played} unit="maps" percent />
                </span>
              </p>
            </div>
          </header>
          {styles.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {styles.map((s) => (
                <li key={s.key}>
                  <Tip tip={s.why}>
                    <span tabIndex={0} className="inline-block pr-2 text-label">
                      {s.label}
                    </span>
                  </Tip>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap gap-x-8 gap-y-3 border-t pt-3">
            <Stat
              label="K/D"
              value={kdText(f)}
              tip={`${countText(f.kills)} kills, ${countText(f.deaths)} deaths, ${rounds}`}
            />
            <Stat label="ADR" value={perRound(f)} tip={`Average damage a round, ${rounds}`} />
            <Stat
              label="KAST"
              value={isSmall(f.kast) ? xOfKast : percentText(f.kast)}
              sample={isSmall(f.kast) ? undefined : xOfKast}
              tip={`${xOfKast} rounds`}
            />
          </div>
          {guns.length > 0 && (
            <ul className="mt-4 border-t pt-2">
              {guns.map((g) => (
                <Gun key={g.weapon} g={g} player={p.name} map={map} />
              ))}
            </ul>
          )}
        </div>
        <div className="min-w-0">
          <AgentsTable agents={p.agents} map={map} />
          {map && (
            <HoldsUp row={row('agent_pool_last20_on_map')} unit="picks" label="First agent" />
          )}
          <div className="mt-4">
            <HabitsTable p={p} oneMap={!!map} />
          </div>
          <SidesLine p={p} />
        </div>
      </section>
    </Card>
  )
}
