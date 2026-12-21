import { useNavigate } from '@tanstack/react-router'
import { Weapon } from '@/api/generated'
import type { OperatorOut } from '@/api/generated'
import { WeaponImage } from '@/components/shared/icons'
import { MIN_HELD, WEAPONS } from '@/lib/game/weapons'
import { useWeaponRounds } from '@/hooks/use-weapon-rounds'
import { useTeamList } from '@/hooks/use-teams'
import { mapTitle, capitalise } from '@/lib/text/format'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

type NoWeaponProps = {
  o: OperatorOut
  team: string
  window?: string
  map?: string
  weapon: Weapon
  against?: string
  agent?: string
}

export function NoWeapon({ o, team, window, map, weapon, against, agent }: NoWeaponProps) {
  const navigate = useNavigate()
  const rounds = useWeaponRounds(team, { window, map, against })
  const teamName = useTeamList().name
  const name = teamName(team)
  const againstName = against && teamName(against)
  const gun = capitalise(weapon)
  const best = WEAPONS.filter((w) => w !== weapon).sort(
    (a, b) => (rounds[b]?.held ?? 0) - (rounds[a]?.held ?? 0),
  )[0]
  const bestRounds = rounds[best]
  const go = (patch: Record<string, string | undefined>) =>
    navigate({ to: '.', search: (s) => ({ ...s, ...patch }) })
  const held = `${o.hold.attacker.count + o.hold.defender.count}/${o.hold.attacker.total + o.hold.defender.total} rounds`
  return (
    <Card asChild className="mt-10 max-w-xl p-(--g) shadow-1">
      <section aria-label={`No ${gun} data`}>
        <WeaponImage weapon={weapon} width={120} />
        <h2 className="mt-3 text-section font-semibold">
          Too few {gun} rounds for {name}
        </h2>
        <p className="mt-1 text-muted-foreground">
          Held in {held}
          {against ? ` against ${againstName}` : ''}
          {map ? ` on ${mapTitle(map)}` : ''} ({o.games} {o.games === 1 ? 'map' : 'maps'}). The page
          needs {MIN_HELD}+ held rounds to say who holds it and where.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {bestRounds && bestRounds.held >= MIN_HELD && (
            <Button
              onClick={() => go({ weapon: best === Weapon.operator ? undefined : best })}
              className="px-4 py-2 font-medium"
            >
              Show the {capitalise(best)}: held in {bestRounds.held}/{bestRounds.of} rounds
            </Button>
          )}
          {against && (
            <Button
              onClick={() => go({ against: undefined })}
              variant="outline"
              className="px-4 py-2 font-medium"
            >
              Remove Against: {againstName}
            </Button>
          )}
          {agent && (
            <Button
              onClick={() => go({ agent: undefined })}
              variant="outline"
              className="px-4 py-2 font-medium"
            >
              Remove Agent: {capitalise(agent)}
            </Button>
          )}
          {map && (
            <Button
              onClick={() => go({ map: undefined })}
              variant="outline"
              className="px-4 py-2 font-medium"
            >
              Remove Map: {mapTitle(map)}
            </Button>
          )}
        </div>
      </section>
    </Card>
  )
}
