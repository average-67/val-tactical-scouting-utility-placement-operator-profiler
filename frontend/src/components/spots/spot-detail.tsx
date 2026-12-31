import type { AbilityRow, Spot } from '@/api/generated'
import { BarList } from '@/components/shared/charts/bars'
import { GoLink } from '@/components/shared/layout/go'
import { useLinks } from '@/hooks/address/use-links'
import { Block } from '@/components/shared/layout/block'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { Share } from '@/components/shared/charts/share'
import { abilityTitle } from '@/lib/map/layer'
import { BUY, capitalise, sideWord } from '@/lib/text/format'

const BUY_ORDER = ['pistol', 'eco', 'half', 'full'] as const

const buyRows = (by: NonNullable<Spot['by_buy']>) =>
  BUY_ORDER.flatMap((k) => (by[k] ? [{ key: k, label: BUY[k], share: by[k] }] : []))

type SpotDetailProps = { s: Spot; ability?: AbilityRow; map?: string }

export function SpotDetail({ s, ability, map }: SpotDetailProps) {
  const links = useLinks()
  const { row } = useAccuracyRows()
  const title = `${capitalise(s.agent)}'s ${abilityTitle(s.ability).toLowerCase()} on ${sideWord(s.side)}${s.callout ? `, near ${s.callout}` : ''}`
  return (
    <Block
      mark="smoke"
      title={title}
      lead="When they cast it: longer bar, more of the rounds with that buy."
      sub="Rounds of each buy type with a cast at this spot, of the team's rounds of that type."
    >
      <div className="grid gap-4 text-body">
        <div>
          Rounds with this cast: <Share share={s.rounds} unit="rounds" percent />. Maps:{' '}
          <Share share={s.maps} unit="maps" percent />
        </div>
        {s.by_buy && <BarList items={buyRows(s.by_buy)} />}
        {s.aim && (
          <div>
            Aimed alike{s.aim.toward ? ` toward ${s.aim.toward}` : ''}:{' '}
            <Share share={s.aim.within} unit="casts" percent />.{' '}
            <HoldsUp row={row('aim_direction')} unit="throws" />
            {s.aim.wall && (
              <>
                {' '}
                The dashed line is an estimated wall, {s.aim.wall.length_m} m along that aim: it is
                not where the wall landed. Rounds with this cast:{' '}
                <Share share={s.rounds} unit="rounds" percent />.
              </>
            )}
          </div>
        )}
        {s.check && (
          <div>
            Earlier events: <Share share={s.check.older} unit="rounds" percent />. Newest event:{' '}
            <Share share={s.check.newer} unit="rounds" percent />.{' '}
            <HoldsUp row={row('counter_still_holds')} unit="spots" />
          </div>
        )}
        {ability?.games?.length ? (
          <div>
            Every{' '}
            <GoLink go={links.ability(ability.ability, map)}>
              {abilityTitle(ability.ability).toLowerCase()}
            </GoLink>{' '}
            cast on this map: <Share share={ability.rounds} unit="rounds" percent />
          </div>
        ) : null}
      </div>
    </Block>
  )
}
