import { useState } from 'react'
import type { Calls } from '@/hooks/use-calls'
import { Garland } from '@/components/app/winter/lights'
import { Gifts, Penguin, Pine, Snowman } from '@/components/app/winter/figures'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Select } from '@/components/filters/select'
import { StepMarks } from '@/components/forecast/call-bar'
import { Outcome } from '@/components/forecast/outcome'
import { BarList, PairBars, Track } from '@/components/shared/bars'
import { Bento, Tile } from '@/components/shared/bento'
import { Glyph } from '@/components/shared/glyph'
import { Hint } from '@/components/shared/hint'
import { HoldsUp } from '@/components/shared/holds-up'
import { Block, Note, Part, Seg } from '@/components/shared/layout'
import { PickTiles } from '@/components/shared/pick-tiles'
import { type Bar, Bars, Legend, Ring, StatTile } from '@/components/shared/plots'
import { EmptyState } from '@/components/shared/section'
import { Share, ShareStack } from '@/components/shared/share'
import { TeamBadge } from '@/components/teams/team-badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useWinter } from '@/hooks/use-winter'
import { type GlyphName, GLYPHS } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { MARKS, picture, ROWS, SIDES, UNIT } from './sample'
import { Spec, useSample } from './spec'

const BARS: Bar[] = [
  ['Taken', 'bg-brand'],
  ['Won', 'bg-positive'],
]

/** Every way to draw a number. */
export function Plots() {
  const of = useSample()
  const [lit, setLit] = useState<string>()
  const rows = ROWS.map((r) => ({ ...r, own: of(r.own), other: of(r.other) }))
  const heights = rows.map((r) => [r.own.count, Math.round(r.own.count * 0.6)])
  return (
    <Bento page="design-plots">
      <Tile id="stat" span={5}>
        <Spec
          mark={MARKS[0]}
          title="How often do they win this?"
          part="StatTile"
          use="One number, the league as a line. Four at most."
        >
          <ul className="grid h-full grid-cols-2 gap-2">
            {rows.slice(0, 4).map((r, i) => (
              <StatTile
                key={r.name}
                mark={MARKS[i]}
                label={r.name}
                share={r.own}
                league={r.other}
                unit={UNIT}
              />
            ))}
          </ul>
        </Spec>
      </Tile>
      <Tile id="ring" span={3}>
        <Spec
          mark={MARKS[1]}
          title="What is their record?"
          part="Ring"
          use="The one share a tile is about."
        >
          <div className="grid h-full place-items-center">
            <Ring label="Won" share={of([29, 48])} unit={UNIT} />
          </div>
        </Spec>
      </Tile>
      <Tile id="bars" span={4}>
        <Spec
          mark={MARKS[2]}
          title="Which picks work?"
          part="Bars"
          use="Two or three counts for up to eight columns."
        >
          <span className="mb-2 block text-caption text-muted-foreground">
            <Legend bars={BARS} />
          </span>
          <ul className="flex justify-between gap-2">
            {rows.map((r, i) => (
              <li key={r.name} className="grid justify-items-center gap-2">
                <span className="h-36">
                  <Bars bars={BARS} values={heights[i]} most={Math.max(1, ...heights.flat())} />
                </span>
                {picture(r.name, 32)}
              </li>
            ))}
          </ul>
        </Spec>
      </Tile>
      <Tile id="list" span={7}>
        <Spec
          mark={MARKS[1]}
          title="What do they pick most?"
          part="BarList"
          use="Up to ten shares. A click can choose one."
        >
          <BarList
            unit={UNIT}
            hl={lit}
            onPick={(k) => setLit(k === lit ? undefined : k)}
            items={rows.map((r) => ({
              key: r.name,
              label: r.name,
              icon: picture(r.name, 28),
              share: r.own,
              ref: r.other,
            }))}
          />
        </Spec>
      </Tile>
      <Tile id="pair" span={5}>
        <Spec
          mark={MARKS[0]}
          title="Who is better at it?"
          part="PairBars"
          use="Two teams, the same question."
        >
          <PairBars
            unit={UNIT}
            names={['Cloud9', 'The other team']}
            items={rows.slice(0, 4).map((r) => ({
              key: r.name,
              label: r.name,
              icon: picture(r.name, 28),
              a: r.own,
              b: r.other,
            }))}
          />
        </Spec>
      </Tile>
    </Bento>
  )
}

/** Tables, and numbers inside text. */
export function Tables() {
  const of = useSample()
  return (
    <Bento page="design-tables">
      <Tile id="table" span={8}>
        <Spec
          mark={MARKS[3]}
          title="How does it change by side?"
          part="Table"
          use="Three columns or more of the same measure. The first one stays when it scrolls."
        >
          <Table label="Example by side">
            <TableHeader>
              <TableRow>
                <TableHead>Pick</TableHead>
                {SIDES.map((s) => (
                  <TableHead key={s}>{s}</TableHead>
                ))}
                <TableHead>All</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ROWS.slice(0, 4).map((r) => (
                <TableRow key={r.name}>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      {picture(r.name, 28)}
                      {r.name}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Share share={of(r.own)} unit={UNIT} percent compact />
                  </TableCell>
                  <TableCell>
                    <Share share={of(r.other)} unit={UNIT} percent compact />
                  </TableCell>
                  <TableCell>
                    <Share
                      share={of([r.own[0] + r.other[0], r.own[1] + r.other[1]])}
                      unit={UNIT}
                      percent
                      compact
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Spec>
      </Tile>
      <Tile id="share" span={4}>
        <Spec
          mark={MARKS[1]}
          title="How is a number written?"
          part="Share, ShareStack, Track"
          use="Percent first, its count beside it. Under 8 only the count, and a faded bar."
        >
          <div className="grid gap-3">
            <Share share={of([29, 48])} unit={UNIT} percent className="text-section" />
            <Share share={of([29, 48])} unit={UNIT} percent compact />
            <Track share={of([29, 48])} line={50} name="league" className="mt-3" />
            <Share share={{ count: 4, total: 6 }} unit={UNIT} percent />
            <Track share={{ count: 4, total: 6 }} />
            <span className="w-fit rounded-sm bg-raised px-4 py-2">
              <ShareStack share={of([29, 48])} />
            </span>
          </div>
        </Spec>
      </Tile>
    </Bento>
  )
}

const steps = (marks: (boolean | undefined)[]): Omit<Calls, 'turn'> =>
  ({
    no: marks.filter((m) => m !== undefined).length + 1,
    of: marks.length,
    calls: marks.map((you) => (you === undefined ? undefined : { name: '', you, us: true })),
  }) as unknown as Omit<Calls, 'turn'>

/** Things to pick from, and what comes after a pick. */
export function Cards() {
  const of = useSample()
  const [picked, setPicked] = useState<string>(ROWS[0].name)
  return (
    <Bento page="design-cards">
      <Tile id="tiles" span={7}>
        <Spec
          mark={MARKS[0]}
          title="Which one do you want to see?"
          part="PickTiles"
          use="Choose one of up to eight. The rest of the page follows."
        >
          <PickTiles
            label="Example picks"
            value={picked}
            onPick={setPicked}
            tiles={ROWS.map((r) => ({
              key: r.name,
              name: r.name,
              image: picture(r.name, 36),
              share: of(r.own),
            }))}
          />
          <p className="mt-3 text-muted-foreground">
            Chosen: <b className="text-foreground">{picked}</b>
          </p>
        </Spec>
      </Tile>
      <Tile id="outcome" span={5}>
        <Spec
          mark={MARKS[1]}
          title="Were you right?"
          part="StepMarks, Outcome"
          use="A task of a few steps, then its answer."
        >
          <StepMarks calls={steps([true, false, true, undefined, undefined])} />
          <Outcome
            title="Cloud9 took"
            taken={ROWS[2].name}
            said={[
              { who: 'You', name: ROWS[2].name, art: picture(ROWS[2].name, 36), right: true },
              { who: 'Forecast', name: ROWS[0].name, art: picture(ROWS[0].name, 36), right: false },
            ]}
          />
        </Spec>
      </Tile>
    </Bento>
  )
}

const VARIANTS = ['default', 'outline', 'secondary', 'ghost', 'link'] as const

/** Everything one presses. */
export function Controls() {
  const [view, setView] = useState('map')
  const [one, setOne] = useState('')
  return (
    <Bento page="design-controls">
      <Tile id="buttons" span={5}>
        <Spec
          mark={MARKS[0]}
          title="Buttons"
          part="Button"
          use="One filled button a page, for its main action."
        >
          <div className="flex flex-wrap items-center gap-3">
            {VARIANTS.map((v) => (
              <Button key={v} variant={v} size="touch">
                {v}
              </Button>
            ))}
            <Button size="touch" disabled>
              disabled
            </Button>
          </div>
        </Spec>
      </Tile>
      <Tile id="choose" span={4}>
        <Spec
          mark={MARKS[3]}
          title="Choices"
          part="Seg, Select"
          use="Seg changes the view, Select what is counted."
        >
          <div className="grid justify-items-start gap-4">
            <Seg
              label="Show"
              value={view}
              onChange={setView}
              options={[
                ['map', 'Map'],
                ['list', 'List'],
                ['table', 'Table'],
              ]}
            />
            <Select
              label="Pick"
              value={one}
              onChange={setOne}
              options={ROWS.map((r) => ({ value: r.name, label: r.name }))}
            />
          </div>
        </Spec>
      </Tile>
      <Tile id="words" span={3}>
        <Spec
          mark={MARKS[2]}
          title="Explain a word"
          part="Hint"
          use="Never the only place for a number."
        >
          <Hint tip="The words behind it, on hover, tap or focus.">Hover or tap me</Hint>
        </Spec>
      </Tile>
    </Bento>
  )
}

/** What a page shows when there is little, nothing or an error. */
export const States = () => (
  <Bento page="design-states">
    <Tile id="holds" span={4}>
      <Block mark={MARKS[1]} title="Did it hold up?" lead="Beside every call we tested.">
        <div className="grid justify-items-start gap-3">
          <HoldsUp label="Tested" row={{ kind: 'win_estimate', result: 'holds_up' }} />
          <HoldsUp label="A record" row={{ kind: 'win_estimate', result: 'record_only' }} />
          <HoldsUp label="Too few" row={{ kind: 'win_estimate', result: 'too_few_games' }} />
        </div>
      </Block>
    </Tile>
    <Tile id="empty" span={4}>
      <Block mark={MARKS[2]} title="Nothing to show" lead="What is missing, and the way out.">
        <div className="*:mt-0">
          <EmptyState
            what="No games on this side"
            why="They played it before the season."
            remove={[{ label: 'Show all games', run: () => {} }]}
          />
        </div>
      </Block>
    </Tile>
    <Tile id="error" span={4}>
      <Block mark={MARKS[3]} title="It failed" lead="What happened, and one button that helps.">
        <div className="*:mt-0">
          <ErrorNotice />
        </div>
      </Block>
    </Tile>
  </Bento>
)

/** Our own signs, and the winter. */
export function Marks() {
  const { on, live } = useWinter()
  return (
    <Bento page="design-marks">
      <Tile id="glyphs" span={7}>
        <Block mark={MARKS[0]} title="Marks" lead="A mark gives its block the colour.">
          <ul className="grid grid-cols-3 gap-2 @md:grid-cols-5 @2xl:grid-cols-7">
            {(Object.keys(GLYPHS) as GlyphName[]).map((g) => (
              <li
                key={g}
                data-tone={TONE[g]}
                className="grid justify-items-center gap-2 rounded-md bg-raised py-3 text-caption text-muted-foreground"
              >
                <Glyph name={g} className="size-7 text-tone" />
                {g}
              </li>
            ))}
          </ul>
        </Block>
      </Tile>
      <Tile id="winter" span={5}>
        <Block mark={MARKS[3]} title="Winter" lead="December to February. Touch one of them.">
          {on ? (
            <div className="relative h-36 overflow-hidden rounded-md bg-background">
              <Garland live={live} className="absolute inset-x-1 top-1" />
              <Pine live={live} className="absolute bottom-1 left-[6%]" />
              <Gifts live={live} className="absolute bottom-1 left-[22%]" />
              <Penguin live={live} className="absolute bottom-1 left-[36%]" />
              <Penguin as="santa" live={live} className="absolute bottom-1 left-[52%]" />
              <Penguin as="cool" live={live} className="absolute bottom-1 left-[68%]" />
              <Snowman live={live} className="absolute right-[5%] bottom-1" />
              <span
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-1"
                style={{ background: 'var(--snow)' }}
              />
            </div>
          ) : (
            <Note>It comes back in December.</Note>
          )}
          <Part title="Teams" className="mt-5">
            <span className="flex gap-3">
              <TeamBadge slug="cloud9" tag="C9" className="size-10" />
              <TeamBadge slug="design-sample" tag="AT" className="size-10" />
            </span>
          </Part>
        </Block>
      </Tile>
    </Bento>
  )
}
