import type { OverviewOut } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block, Grid2 } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { mapTitle } from '@/lib/text/format'

type BetweenMapsProps = { o: OverviewOut }

export function BetweenMapsBlock({ o }: BetweenMapsProps) {
  const { after_lost_map_pick: picks, half_lead_held: lead } = o.between_maps
  return (
    <Grid2>
      <Block
        title="What do they do between maps?"
        sub="Counted from recorded series. History, not a forecast."
      >
        <h3 className="text-label text-muted-foreground">Own pick after a lost map</h3>
        {picks.length === 0 ? (
          <p className="mt-1 text-muted-foreground">No own pick after a lost map in this window.</p>
        ) : (
          <BarList
            unit="lost maps"
            items={picks.map((p) => ({
              key: p.map,
              label: mapTitle(p.map),
              icon: <MapImage map={p.map} width={44} height={20} />,
              share: { count: p.count, total: p.total },
            }))}
          />
        )}
        <p className="mt-3">
          Maps won after leading at half: <Share share={lead} unit="maps" percent />
        </p>
      </Block>
      <Block
        title="First duels with and without a flash"
        sub="Round's first kill won by the team, with a teammate's flash in the 2 s before it or without. History, not a forecast."
      >
        <BarList
          unit="first duels"
          items={[
            { key: 'with', label: 'With a flash', share: o.duels.with_flash },
            { key: 'without', label: 'Without a flash', share: o.duels.without_flash },
          ]}
        />
      </Block>
    </Grid2>
  )
}
