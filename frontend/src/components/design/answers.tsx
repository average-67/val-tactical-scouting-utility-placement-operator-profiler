import { Bento, Tile } from '@/components/shared/bento'
import { Hero, PictureTile } from '@/components/shared/hero'
import { numberOf } from '@/lib/stats/shapes'
import { HERO, MARKS, ROWS, UNIT } from './sample'
import { Skeleton } from '@/components/ui/skeleton'
import { useSample, useSampleState } from './spec'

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
