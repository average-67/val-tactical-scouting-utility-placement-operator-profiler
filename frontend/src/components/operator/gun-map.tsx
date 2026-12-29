import type { Side } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Skeleton } from '@/components/ui/skeleton'
import { Gun } from '@/components/shared/icons'
import { Select } from '@/components/filters/select'
import { Block } from '@/components/shared/layout'
import { fewKey } from '@/components/shared/legend'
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
  [View.hold]: 'Where the holder stands on defence. Press a time in the round.',
  [View.heat]: 'Brighter: they spend more of the round there with this gun.',
  [View.kill]: 'Where they stood when they got the kill.',
  [View.death]: 'Where they stood when they were killed.',
}

const COUNTED: Record<View, string> = {
  [View.hold]: 'rounds',
  [View.heat]: 'seconds',
  [View.aim]: 'kills',
  [View.kill]: 'kills',
  [View.death]: 'deaths',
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
  const { g, map } = props
  const { gun, kills, fights } = g
  const mapped = useGunMap(props)
  const { views, view, setView } = mapped
  const total = allKills(kills)
  return (
    <Block
      mark="crosshair"
      title={`Where do they fight on ${mapTitle(map)}?`}
      sub="A spot is drawn after 3 kills from it. The view stops where a wall stops the eye."
      lead="Choose what to show and a gun."
      controls={
        !g.missing && (
          <Select
            label="Show"
            value={view}
            options={views.map(([value, label]) => ({ value, label }))}
            onChange={(v) => setView(v as View)}
            required
          />
        )
      }
    >
      <PickTiles
        label="Guns"
        value={g.missing ? undefined : gun}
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
              share: fights && { count: k.kills, total },
              tip:
                fights &&
                tip(
                  `${capitalise(k.gun)}: share of their gun kills`,
                  gamesLine({ count: k.kills, total }, 'kills'),
                  k.by && `Most of the busiest places: ${k.by.player} on ${capitalise(k.by.agent)}`,
                ),
            })),
        ]}
      />
      {!g.missing && <GunDetail {...props} mapped={mapped} />}
    </Block>
  )
}

type GunDetailProps = GunMapProps & { mapped: ReturnType<typeof useGunMap> }

function GunDetail({ g, map, side, mapped }: GunDetailProps) {
  const { gun, kills, fights } = g
  const { timing, lines, view, source, on } = mapped
  return (
    <>
      {gun !== ALL && (
        <GunCard
          gun={gun}
          side={side}
          map={map}
          by={kills.find((k) => k.gun === gun)?.by}
          ranges={(fights?.ranges ?? []).filter((r) => r.weapon === gun && on(r))}
        />
      )}
      <p className="mt-3 text-muted-foreground">{READ[view]}</p>
      <div data-few={fewKey(COUNTED[view])} className="few-said mt-3">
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
      </div>
    </>
  )
}

export function GunPickBlock({ g }: { g: PickedGun }) {
  const held = (g.o?.weapons ?? []).filter((w) => w.held.count >= MIN_HELD || w.weapon === g.gun)
  return (
    <Block
      mark="crosshair"
      title="Choose a gun"
      lead="The cards below follow the gun."
      sub="Share of their rounds with the gun held at the end of the buy phase."
    >
      <PickTiles
        label="Guns"
        value={g.missing ? undefined : g.gun}
        onPick={g.pick}
        tiles={[
          ...held.map((w) => ({
            key: w.weapon as string,
            name: capitalise(w.weapon),
            image: <Gun weapon={w.weapon} width={96} />,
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
