import { Side, Weapon } from '@/api/generated'
import { SIDE_OPTIONS } from '@/components/map/side-options'
import { MapSide } from '@/components/map/use-map-view'
import { useSideSearch } from '@/components/map/use-side-search'
import { FailedNote } from '@/components/errors/failed-note'
import { Skeleton } from '@/components/ui/skeleton'
import { Gun } from '@/components/shared/icons'
import { Block, Seg } from '@/components/shared/layout'
import { PickTiles } from '@/components/shared/pick-tiles'
import { ok } from '@/lib/query/api'
import { capitalise, mapTitle } from '@/lib/text/format'
import { GunCard } from './gun-card'
import { GunView } from './gun-views'
import { ALL, shown, useGunMap, View } from './use-gun-map'

const READ: Record<View, string> = {
  [View.aim]:
    'Each cone is what they see from a spot they killed from. The dot is their usual kill.',
  [View.hold]: 'Where the holder stands on defence. Pick a time in the round.',
  [View.heat]: 'Brighter: they spend more of the round there with this gun.',
  [View.kill]: 'Where they stood when they got the kill.',
  [View.death]: 'Where they stood when they were killed.',
}
type GunMapProps = {
  team: string
  map: string
  window?: string
  against?: string
  side?: Side
  weapon: Weapon
  thin: boolean
}

export function GunMapBlock(props: GunMapProps) {
  const { map, side } = props
  const onSide = useSideSearch()
  const { gun, pick, kills, fights, timing, lines, views, view, setView, source, on } =
    useGunMap(props)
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
        onPick={pick}
        tiles={[
          { key: ALL, name: 'All guns', image: <Gun weapon="vandal" width={76} /> },
          ...kills.filter(shown).map((k) => ({
            key: k.gun,
            name: capitalise(k.gun),
            image: <Gun weapon={k.gun} width={76} />,
            note: `${k.kills} kills${k.by ? `, ${k.by.player}` : ''}`,
            tip: k.by && `${k.by.player} makes most of them, on ${capitalise(k.by.agent)}`,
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
        <Seg label="Side" value={side ?? MapSide.both} options={SIDE_OPTIONS} onChange={onSide} />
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
