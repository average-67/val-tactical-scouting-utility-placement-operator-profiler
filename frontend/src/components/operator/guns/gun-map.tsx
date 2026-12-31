import type { Side } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Skeleton } from '@/components/ui/skeleton'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { Gun } from '@/components/shared/pictures/icons'
import { Select } from '@/components/filters/select'
import { Block } from '@/components/shared/layout/block'
import { fewKey } from '@/components/shared/charts/legend'
import { PickTiles } from '@/components/shared/cards/pick-tiles'
import { MIN_HELD } from '@/lib/game/weapons/weapons'
import { isRare } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'
import { ok } from '@/lib/query/api'
import { capitalise, mapTitle } from '@/lib/text/format'
import { allKills, type GunUse } from '@/components/operator/fights-data'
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

const busiestRow = ({ player, agent }: NonNullable<GunUse['by']>) => ({
  name: 'Most kills there',
  value: player,
  note: `on ${capitalise(agent)}`,
  icon: <AgentIcon name={agent} size={20} />,
})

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
            image: <Gun weapon="vandal" name="All guns" width={76} />,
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
                shareCard(
                  `${capitalise(k.gun)} kills`,
                  { count: k.kills, total },
                  {
                    unit: 'kills',
                    sub: 'Share of their gun kills',
                    rows: k.by ? [busiestRow(k.by)] : [],
                  },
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
  const { timing, lines, view, source } = mapped
  return (
    <>
      {gun !== ALL && <GunCard gun={gun} map={map} by={kills.find((k) => k.gun === gun)?.by} />}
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
  const held = (g.o?.weapons ?? []).filter(
    (w) => (w.held.count >= MIN_HELD && !isRare(w.held)) || w.weapon === g.gun,
  )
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
            tip: shareCard(`Rounds with the ${capitalise(w.weapon)}`, w.held, {
              unit: 'rounds',
              league: w.league,
            }),
          })),
          ...(g.held
            ? []
            : [{ key: g.gun, name: capitalise(g.gun), image: <Gun weapon={g.gun} width={76} /> }]),
        ]}
      />
    </Block>
  )
}
