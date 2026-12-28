import type { Side } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Skeleton } from '@/components/ui/skeleton'
import { Gun } from '@/components/shared/icons'
import { Block, Seg } from '@/components/shared/layout'
import { PickTiles } from '@/components/shared/pick-tiles'
import { MIN_HELD } from '@/lib/game/weapons'
import { gamesLine, shareTip, tip } from '@/lib/stats/tip'
import { ok } from '@/lib/query/api'
import { capitalise, mapTitle } from '@/lib/text/format'
import { allKills } from './fights-data'
import { GunCard } from './gun-card'
import { GunView } from './gun-views'
import { ALL, type PickedGun, shown, useGunMap, View } from './use-gun-map'

const READ: Record<View, string> = {
  [View.aim]:
    'Each cone is what they see from a spot they killed from. The dot is their usual kill.',
  [View.hold]: 'Where the holder stands on defence. Pick a time in the round.',
  [View.heat]: 'Brighter: they spend more of the round there with this gun.',
  [View.kill]: 'Where they stood when they got the kill.',
  [View.death]: 'Where they stood when they were killed.',
}
type GunMapProps = {
  g: PickedGun
  team: string
  map: string
  window?: string
  against?: string
  side?: Side
}

export function GunMapBlock(props: GunMapProps) {
  const { g, map, side } = props
  const { gun, kills, fights } = g
  const { timing, lines, views, view, setView, source, on } = useGunMap(props)
  const total = allKills(kills)
  return (
    <Block
      mark="crosshair"
      title={`Where do they fight on ${mapTitle(map)}?`}
      sub="A spot is drawn after 3 kills from it. The view stops where a wall stops the eye."
      lead="Pick a gun, then what to show."
    >
      <PickTiles
        label="Guns"
        value={gun}
        onPick={g.pick}
        tiles={[
          {
            key: ALL,
            name: 'All guns',
            image: <Gun weapon="vandal" width={76} />,
            note: fights && `${(total / Math.max(fights.games, 1)).toFixed(0)} kills a map`,
          },
          ...kills
            .filter((k) => shown(k) || k.gun === gun)
            .map((k) => ({
              key: k.gun,
              name: capitalise(k.gun),
              image: <Gun weapon={k.gun} width={76} />,
              share: { count: k.kills, total },
              tip: tip(
                `${capitalise(k.gun)}: share of their gun kills`,
                gamesLine({ count: k.kills, total }, 'kills'),
                k.by && `Most of the busiest places: ${k.by.player} on ${capitalise(k.by.agent)}`,
              ),
            })),
        ]}
      />
      {gun !== ALL && (
        <GunCard
          gun={gun}
          side={side}
          by={kills.find((k) => k.gun === gun)?.by}
          ranges={(fights?.ranges ?? []).filter((r) => r.weapon === gun && on(r))}
        />
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Seg label="Show" value={view} options={views} onChange={setView} />
      </div>
      <p className="mt-3 text-muted-foreground">{READ[view]}</p>
      {source.isPending ? (
        <Skeleton role="status" className="mt-4 h-[420px]" aria-label="Loading" />
      ) : !ok(source.data) ? (
        <FailedNote res={source.data} />
      ) : (
        <GunView
          view={view}
          map={map}
          gun={gun}
          side={side}
          fights={fights}
          timing={timing}
          lines={lines}
        />
      )}
    </Block>
  )
}

export function GunPickBlock({ g }: { g: PickedGun }) {
  const held = (g.o?.weapons ?? []).filter((w) => w.held.count >= MIN_HELD || w.weapon === g.gun)
  return (
    <Block
      mark="crosshair"
      title="Which gun do you want to see?"
      lead="The cards below follow the gun."
      sub="Share of their rounds with the gun held at the end of the buy phase."
    >
      <PickTiles
        label="Guns"
        value={g.gun}
        onPick={g.pick}
        tiles={[
          ...held.map((w) => ({
            key: w.weapon as string,
            name: capitalise(w.weapon),
            image: <Gun weapon={w.weapon} width={76} />,
            share: w.held,
            tip: shareTip(
              `${capitalise(w.weapon)}: rounds they had one`,
              w.held,
              w.league,
              'rounds',
            ),
          })),
          ...(g.held
            ? []
            : [{ key: g.gun, name: capitalise(g.gun), image: <Gun weapon={g.gun} width={76} /> }]),
        ]}
      />
    </Block>
  )
}
