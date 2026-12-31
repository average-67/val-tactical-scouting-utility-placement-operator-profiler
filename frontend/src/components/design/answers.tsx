import { Bento, Tile } from '@/components/shared/bento'
import { Hero, type HeroProps, PictureTile } from '@/components/shared/hero'
import { HoldsUp } from '@/components/shared/holds-up'
import { numberOf } from '@/lib/stats/shapes'
import { HERO, MARKS, ROWS, UNIT } from './sample'
import { Skeleton } from '@/components/ui/skeleton'
import { useSample, useSampleState } from './spec'
import { TEAMS } from './share-samples'

type HeroAction = NonNullable<HeroProps['actions']>[number]

/** How every page opens: the answer, and one or two things beside it. */
export function Answers() {
  const of = useSample()
  const [own, other, third] = ROWS.map((r) => of(r.own))
  const state = useSampleState()
  if (state === 'loading') return <Skeleton aria-label="Loading" className="mt-(--g) h-96" />
  return (
    <Bento page="design-answers">
      <Tile id="hero" span={8} tall narrow="row">
        <Hero
          mark={MARKS[0]}
          title="The first tile of every page"
          sub="Hero: one answer, its picture and its numbers."
          name={HERO.name}
          note="The answer in one name"
          ground={HERO.ground}
          figure={HERO.figure}
          test={<HoldsUp row={{ kind: 'win_estimate', result: 'holds_up' }} />}
          actions={[
            { label: 'The main way on', to: TEAMS as HeroAction['to'] },
            { label: 'A second one', to: TEAMS as HeroAction['to'] },
          ]}
          stats={[
            {
              label: 'Won',
              ...numberOf(own!, UNIT),
              league: state === 'none' ? undefined : 'league 43%',
            },
            { label: 'Without the league', ...numberOf(other!, UNIT) },
            { label: 'At most three', ...numberOf(third!, UNIT) },
          ]}
        >
          One sentence says what to do about it.
        </Hero>
      </Tile>
      <Tile id="drawn" span={12}>
        <Hero
          mark={MARKS[1]}
          title="A thing where no figure stands"
          sub="Hero with art: the picture is drawn on the right."
          name={HERO.name}
          ground={HERO.ground}
          art={HERO.art}
          labels={['A label under the picture', 'And another']}
        >
          The same tile, for a thing or a piece of a map.
        </Hero>
      </Tile>
      {HERO.beside.map((b, i) => (
        <Tile key={b.title} id={`beside-${i + 1}`} span={4}>
          <PictureTile
            name={i ? 'Without a page' : 'PictureTile'}
            call={{
              ...b,
              page: i ? undefined : ({ to: '/design' } as never),
              ...numberOf(of(ROWS[i]!.own), UNIT),
            }}
          />
        </Tile>
      ))}
    </Bento>
  )
}
