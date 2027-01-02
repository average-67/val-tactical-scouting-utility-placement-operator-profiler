import { useState } from 'react'
import type { Calls } from '@/hooks/data/use-calls'
import { WinterScene } from '@/components/app/winter/scenes'
import { ErrorNotice } from '@/components/errors/error-notice'
import { FailedNote } from '@/components/errors/failed-note'
import { Select } from '@/components/filters/select'
import { StepMarks } from '@/components/forecast/call-bar'
import { Outcome } from '@/components/forecast/outcome'
import { ShareBar } from '@/components/shared/charts/bars'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { Glyph } from '@/components/shared/pictures/glyph'
import { Hint } from '@/components/shared/tips/hint'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { AheadBar, Signature } from '@/components/shared/cards/signature'
import { Note, Part, Seg } from '@/components/shared/layout/block'
import { PickTiles } from '@/components/shared/cards/pick-tiles'
import { EmptyState } from '@/components/shared/layout/section'
import { TIP_SURFACE } from '@/components/shared/tips/tip-body'
import { TeamBadge } from '@/components/teams/team-badge'
import { Button } from '@/components/ui/button'
import { useWinter } from '@/hooks/screen/use-winter'
import { type GlyphName, GLYPHS } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { shareCard } from '@/lib/stats/tip-cards'
import { cn } from '@/lib/utils'
import { MARKS, picture, ROWS, UNIT } from './sample'
import { Spec, useSample } from './spec'

const NOTE = 'The words behind it, for the pointer, a finger and the keyboard.'

const steps = (marks: (boolean | undefined)[]): Omit<Calls, 'turn'> =>
  ({
    no: marks.filter((m) => m !== undefined).length + 1,
    of: marks.length,
    calls: marks.map((you) => (you === undefined ? undefined : { name: '', you, us: true })),
  }) as unknown as Omit<Calls, 'turn'>

export function Cards() {
  const of = useSample()
  const [picked, setPicked] = useState<string>(ROWS[0].name)
  const [side, setSide] = useState('both')
  const tile = (r: (typeof ROWS)[number], size: number) => ({
    key: r.name,
    name: r.name,
    image: picture(r.name, size),
    share: of(r.own),
    tip: shareCard(r.name, of(r.own), { unit: UNIT }),
  })
  return (
    <Bento page="design-cards">
      <Tile id="tiles" span={12}>
        <Spec
          mark={MARKS[0]}
          title="Which one do you want to see?"
          part="PickTiles, beside, tight"
          use="Choose one of up to eight. The rest of the page follows."
        >
          <div className="grid gap-4">
            <PickTiles
              label="Example picks"
              value={picked}
              onPick={setPicked}
              tiles={ROWS.map((r) => tile(r, 36))}
            />
            <PickTiles
              beside
              label="Picks with the picture beside"
              value={picked}
              onPick={setPicked}
              tiles={ROWS.slice(0, 4).map((r) => tile(r, 48))}
            />
            <PickTiles
              beside="tight"
              label="Picks in a tight row"
              value={picked}
              onPick={setPicked}
              tiles={ROWS.slice(0, 4).map((r) => tile(r, 56))}
            />
          </div>
          <p className="mt-3 text-muted-foreground">
            Chosen: <b className="text-foreground">{picked}</b>
          </p>
        </Spec>
      </Tile>
      <Tile id="outcome" span={6}>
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
      <Tile id="block" span={6}>
        <Spec
          mark={MARKS[2]}
          title="What does a card hold?"
          part="Block"
          use="A mark, the question, the controls, the picture."
          more="The question holds the longer words. A test badge stands after it, a short word in the corner."
          test={<HoldsUp row={{ kind: 'win_estimate', result: 'holds_up' }} />}
          few="games"
          controls={
            <Seg
              label="Side"
              value={side}
              options={[
                ['both', 'Both'],
                ['one', 'One'],
              ]}
              onChange={setSide}
            />
          }
        >
          <ShareBar share={of([29, 48])} />
        </Spec>
      </Tile>
      <Tile id="signature" span={12}>
        <Spec
          mark={MARKS[0]}
          title="What fills a big card?"
          part="Signature, AheadBar"
          use="Three faces and one bar against a line, under the big name."
        >
          <p className="mb-4 text-label text-muted-foreground">
            <Signature
              label="Most picked"
              picks={ROWS.slice(0, 3).map((r) => ({
                name: r.name,
                icon: picture(r.name, 32),
                tip: shareCard(r.name, of(r.own), { unit: UNIT }),
              }))}
            />
          </p>
          <AheadBar
            label="Wins more with it"
            part={0.68}
            line={0.57}
            note="Without it 57%, 103/180 games"
            value="+11 points"
          />
        </Spec>
      </Tile>
    </Bento>
  )
}

const VARIANTS = ['default', 'outline', 'ghost'] as const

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
          <div className="grid grid-cols-[minmax(0,1fr)] justify-items-start gap-2">
            <Hint tip={NOTE}>Press this word</Hint>
            <p className="text-label text-muted-foreground">It opens a note like this one:</p>
            <p className={cn(TIP_SURFACE, 'max-w-full rounded-md p-3')}>{NOTE}</p>
          </div>
        </Spec>
      </Tile>
    </Bento>
  )
}

export const States = () => (
  <Bento page="design-states">
    <Tile id="holds" span={4}>
      <Spec
        mark={MARKS[1]}
        title="Did it hold up?"
        part="HoldsUp"
        use="Beside every call we tested."
      >
        <div className="grid justify-items-start gap-3">
          <HoldsUp label="Tested" row={{ kind: 'win_estimate', result: 'holds_up' }} />
          <HoldsUp label="A record" row={{ kind: 'win_estimate', result: 'record_only' }} />
          <HoldsUp label="Too few" row={{ kind: 'win_estimate', result: 'too_few_games' }} />
        </div>
      </Spec>
    </Tile>
    <Tile id="empty" span={4}>
      <Spec
        mark={MARKS[2]}
        title="Nothing to show"
        part="EmptyState"
        use="What is missing, and the way out."
      >
        <div className="*:mt-0">
          <EmptyState
            what="No games on this side"
            why="They played it before the season."
            remove={[{ label: 'Show all games', run: () => {} }]}
          />
        </div>
      </Spec>
    </Tile>
    <Tile id="error" span={4}>
      <Spec
        mark={MARKS[3]}
        title="It failed"
        part="ErrorNotice, FailedNote"
        use="What happened, and one button that helps."
      >
        <div className="grid gap-3 *:mt-0">
          <ErrorNotice />
          <FailedNote />
        </div>
      </Spec>
    </Tile>
  </Bento>
)

export function Marks() {
  const { on, live } = useWinter()
  return (
    <Bento page="design-marks">
      <Tile id="glyphs" span={7}>
        <Spec title="Marks" part="Glyph" use="One in front of every title.">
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
        </Spec>
      </Tile>
      <Tile id="winter" span={5}>
        <Spec
          mark={MARKS[3]}
          title="Winter"
          part="winter, TeamBadge"
          use="December to February. Touch one of them."
        >
          {on ? (
            <div className="relative h-24 overflow-hidden rounded-md bg-background">
              <WinterScene place="design" live={live} />
            </div>
          ) : (
            <Note>It comes back in December.</Note>
          )}
          <Part title="Teams" className="mt-5">
            <span className="flex gap-3">
              <TeamBadge slug="cloud9" tag="C9" className="size-10" />
              <TeamBadge slug="Atlas" tag="AT" className="size-10" />
            </span>
          </Part>
        </Spec>
      </Tile>
    </Bento>
  )
}
