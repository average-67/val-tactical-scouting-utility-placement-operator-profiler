import { Bento, Tile } from '@/components/shared/bento'
import { Dashes } from '@/components/shared/bars'
import { Hero, PictureTile } from '@/components/shared/hero'
import { numberOf } from '@/lib/stats/shapes'
import { HERO, MARKS, ROWS, UNIT } from './sample'
import { Spec, useSample } from './spec'

/** How every page opens: the answer, and one or two things beside it. */
export function Answers() {
  const of = useSample()
  const [own, other, third] = ROWS.map((r) => of(r.own))
  return (
    <Bento page="design-answers">
      <Tile id="hero" span={8} tall narrow="row">
        <Hero
          mark={MARKS[0]}
          title="The first tile of every page"
          sub="Hero: the picture stays dark in both themes."
          name={HERO.name}
          note="The answer in one name"
          ground={HERO.ground}
          figure={HERO.figure}
          stats={[
            { label: 'Won', ...numberOf(own!, UNIT) },
            { label: 'The league', ...numberOf(other!, UNIT) },
            { label: 'At most three', ...numberOf(third!, UNIT) },
          ]}
        >
          One sentence says what to do about it.
        </Hero>
      </Tile>
      {HERO.beside.map((b, i) => (
        <Tile key={b.title} id={`beside-${i + 1}`} span={4}>
          <PictureTile
            name={i ? 'And one more' : 'PictureTile'}
            call={{ ...b, page: { to: '/design' } as never, ...numberOf(of(ROWS[i]!.own), UNIT) }}
          />
        </Tile>
      ))}
      <Tile id="dashes" span={12}>
        <Spec
          mark={MARKS[1]}
          title="Who has the most of it?"
          part="Dashes"
          use="Under a number in a table, one colour for each column."
        >
          <ul className="flex flex-wrap gap-8">
            {ROWS.map((r) => (
              <li key={r.name} className="tabular-nums">
                {of(r.own).count} <span className="text-muted-foreground">{r.name}</span>
                <Dashes part={of(r.own).count / Math.max(1, of(ROWS[0].own).count)} />
              </li>
            ))}
          </ul>
        </Spec>
      </Tile>
    </Bento>
  )
}
