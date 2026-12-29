import { type ReactNode, useState } from 'react'
import { CircleDot, Clock, Shield } from 'lucide-react'
import { HeatLegend } from '@/components/map/heat-legend'
import { BarList, Dashes, PairBars } from '@/components/shared/bars'
import { Columns } from '@/components/shared/columns'
import { GapChart } from '@/components/shared/gap-chart'
import { GapList } from '@/components/shared/gap-list'
import { GoLink, GoPicture, GoSign } from '@/components/shared/go'
import { Heat, HeatCell } from '@/components/shared/heat-cell'
import { IconShares } from '@/components/shared/icon-shares'
import { LEAGUE_DOT, Legend } from '@/components/shared/legend'
import { Block, Seg, SubHead } from '@/components/shared/layout'
import { PhotoTile } from '@/components/shared/photo-tile'
import { Mirror, Plot, Ring } from '@/components/shared/plots'
import { Stack } from '@/components/shared/stack'
import { Stat, Stats } from '@/components/shared/stat'
import { TimeDots } from '@/components/shared/time-dots'
import { Hint } from '@/components/shared/hint'
import { Button } from '@/components/ui/button'
import { Table } from '@/components/ui/table'
import type { Go } from '@/lib/nav/go'
import { type GlyphName, GLYPHS } from '@/lib/game/glyphs'
import { scaleTo } from '@/lib/stats/scale'
import { tip } from '@/lib/stats/tip'
import { MARKS, photo, picture, ROWS } from './sample'
import { signedText } from '@/lib/text/units'

const share = (count: number, total: number) => ({ count, total })

const LEAGUE = share(210, 420)

const SIGNS = Object.keys(GLYPHS) as GlyphName[]

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

const BARS = [
  { key: 'one', label: 'First measure', share: share(24, 40), ref: LEAGUE },
  { key: 'two', label: 'Second measure', share: share(12, 40), ref: share(160, 420) },
  { key: 'few', label: 'Few games', share: share(2, 5), ref: LEAGUE },
  { key: 'none', label: 'No games', share: share(0, 0) },
]

const PARTS = [
  { key: 'a', count: 18, fill: 'bg-chart-1 text-primary-foreground', text: '45%' },
  { key: 'b', count: 14, fill: 'bg-chart-2 text-background', text: '35%' },
  { key: 'c', count: 8, fill: 'bg-chart-5 text-background', text: '20%' },
]

const LEAGUE_PARTS = PARTS.map((p, i) => ({ ...p, count: [160, 160, 100][i] }))

const ICONS = [CircleDot, Clock, Shield]

const AMOUNTS = [3, 7, 12, 9, 14, 6, 10, 8]

const MINUTES = Array.from({ length: 30 }, (_, i) => 6 + ((i * 7) % 11))

type SampleProps = { title: string; mark?: GlyphName; controls?: ReactNode; children: ReactNode }

const Sample = ({ title, mark = MARKS[0], controls, children }: SampleProps) => (
  <Block mark={mark} title={title} lead="" sub="" controls={controls}>
    {children}
  </Block>
)

function Shares() {
  const [side, setSide] = useState('both')
  const [picked, setPicked] = useState<string>()
  return (
    <>
      <Sample title="Main numbers">
        <Stats label="Main numbers">
          <Stat mark={SIGNS[0]} label="First measure" share={share(24, 40)} league={LEAGUE} />
          <Stat mark={SIGNS[1]} label="Second measure" share={share(12, 40)} league={LEAGUE} />
          <Stat label="Few games" share={share(2, 5)} league={LEAGUE} />
          <Stat label="A count" value="8.4" sample="40 games" />
        </Stats>
      </Sample>
      <Sample
        title="Share of a total"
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
        <BarList
          items={BARS}
          unit="games"
          hl={picked}
          onPick={(k) => setPicked(k === picked ? undefined : k)}
        />
      </Sample>
    </>
  )
}

const COUNTS = [
  { name: 'Taken', look: 'bg-side-1' },
  { name: 'Won', look: 'bg-positive' },
  { name: 'Lost', look: 'bg-negative' },
]

const COLUMN_TONES = ['bg-gold-tone', 'bg-green-tone', 'bg-violet-tone']

const Pictures = () => (
  <>
    <Sample title="Counts side by side" mark={MARKS[1]}>
      <Plot
        label="Counts side by side"
        bars={COUNTS}
        note="Number of games"
        items={ROWS.map((r, i) => ({
          key: r.name,
          values: [r.own[0], r.own[0] - 4 - i, 4 + i],
          tip: tip(r.name, `${r.own[0]}/${r.own[1]} games`),
          under: (
            <>
              {picture(r.name, 40, 'rounded-full')}
              <span className="text-label font-semibold">{r.name}</span>
              <span className="xn">
                {r.own[0]}/{r.own[1]}
              </span>
            </>
          ),
        }))}
      />
    </Sample>
    <Sample title="For and against" mark={MARKS[0]}>
      <Mirror
        label="For and against"
        names={['Lost', 'Won']}
        unit="games"
        rows={ROWS.slice(0, 4).map((r) => ({
          key: r.name,
          label: r.name,
          icon: picture(r.name, 32, 'rounded-full'),
          left: share(r.other[0], r.other[1]),
          right: share(r.own[0], r.own[1]),
        }))}
      />
    </Sample>
    <Sample title="The one share it is about" mark={MARKS[2]}>
      <div className="grid h-full grid-cols-2 place-items-center gap-4">
        <Ring label="Won" share={share(29, 48)} unit="games" league={share(500, 1000)} />
        <Ring label="Few games" share={share(3, 6)} unit="games" />
      </div>
    </Sample>
    <Sample title="A thing as its picture" mark={MARKS[2]}>
      <ul className="grid h-full grid-cols-3 gap-2">
        {ROWS.slice(0, 3).map((r) => (
          <li key={r.name}>
            <PhotoTile
              art={photo(r.name)}
              name={r.name}
              share={share(r.own[0], r.own[1])}
              bar
              className="min-h-44"
            />
          </li>
        ))}
      </ul>
    </Sample>
    <Sample title="Who has the most of it?" mark={MARKS[3]}>
      <Table label="Dashes under numbers">
        <thead>
          <tr>
            <th>Name</th>
            <th>First</th>
            <th>Second</th>
            <th>Third</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.slice(0, 4).map((r) => (
            <tr key={r.name}>
              <td>{r.name}</td>
              {[r.own[0], r.other[0], r.own[0] + r.other[0]].map((n, i) => (
                <td key={i}>
                  <span className="inline-block w-14">
                    {n}
                    <Dashes part={n / [31, 30, 54][i]!} fill={COLUMN_TONES[i]} />
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
    </Sample>
  </>
)

const Gaps = () => (
  <>
    <Sample title="Two shares">
      <PairBars
        unit="games"
        names={['This team', 'League']}
        items={BARS.slice(0, 3).map(({ key, label, share: a }) => ({
          key,
          label,
          a,
          b: LEAGUE,
        }))}
      />
    </Sample>
    <Sample title="Gap to the league">
      <GapList
        items={[
          { key: 'more', label: 'More', value: 9.2, league: 8, text: '9.2' },
          { key: 'less', label: 'Less', value: 7.6, league: 8, text: '7.6' },
          { key: 'few', label: 'Few games', value: 8.8, league: 8, text: '8.8', small: true },
        ].map((x) => ({
          ...x,
          leagueText: '8.0',
          games: x.small ? '5 games' : '40 games',
          tip: tip(x.label, x.text),
        }))}
      />
    </Sample>
    <Sample title="Gap over steps">
      <GapChart
        names={['This team', 'League']}
        least={1000}
        axis="Step"
        few="games"
        steps={[200, 900, -400, -1200, 300, 1500].map((gap, i) => ({
          key: String(i),
          label: i + 1,
          gap,
          few: i === 5,
          text: signedText(gap),
          tip: tip(`Step ${i + 1}`, signedText(gap)),
        }))}
      />
    </Sample>
  </>
)

const Steps = () => (
  <>
    <Sample title="Parts of a whole">
      <Legend
        items={PARTS.map((p, i) => ({
          name: ['Part one', 'Part two', 'The rest'][i],
          look: p.fill,
        }))}
      />
      <Stack
        parts={PARTS.map((p) => ({ ...p, tip: tip(p.text, `${p.count}/40 games`) }))}
        total={40}
        league={{ parts: LEAGUE_PARTS, total: 420 }}
      />
    </Sample>
    <Sample title="Amount per step">
      <Columns
        label="Amount per step"
        scale={scaleTo(Math.max(...AMOUNTS))}
        steps={AMOUNTS.map((value, i) => ({
          key: String(i),
          parts: [{ key: 'one', value, fill: 'bg-bar' }],
          tip: tip(`Step ${i + 1}`, String(value)),
          foot: <span className="text-label text-muted-foreground">{i + 1}</span>,
        }))}
      />
      <div className="mt-6">
        <SubHead>Many steps</SubHead>
        <Columns
          sm
          label="Many steps"
          ends={['1 min', '30 min']}
          scale={scaleTo(Math.max(...MINUTES), 2)}
          steps={MINUTES.map((value, i) => ({
            key: String(i),
            parts: [{ key: 'one', value, fill: 'bg-bar' }],
            tip: tip(`${i + 1} min`, String(value)),
          }))}
        />
      </div>
    </Sample>
  </>
)

const TEAMS: Go = { to: '/teams' }

const TILE = 'relative rounded-md bg-raised p-3 font-mono text-section font-semibold'

const Clicks = () => (
  <>
    <Sample title="Opens a page">
      <div className="grid gap-4">
        <p>
          <GoLink go={TEAMS}>A name</GoLink> in a sentence, and a word with{' '}
          <Hint tip="The note behind the word.">a note</Hint>
        </p>
        <div className={TILE}>
          <GoLink go={TEAMS} whole className="no-underline">
            A card
            <GoSign />
          </GoLink>
        </div>
        <span>
          <GoPicture go={TEAMS} label="A picture">
            <Shield aria-hidden className="size-10 rounded-sm bg-raised p-2" />
          </GoPicture>
        </span>
        <Button variant="outline" size="touch" className="w-fit">
          A button
        </Button>
        <BarList unit="games" items={BARS.slice(0, 2).map((b) => ({ ...b, link: TEAMS }))} />
      </div>
    </Sample>
    <Sample title="Only to read">
      <div className="grid gap-4">
        <p>A name in a sentence</p>
        <div className={TILE}>A card</div>
        <Shield aria-hidden className="size-10 rounded-sm bg-raised p-2" />
        <BarList unit="games" items={BARS.slice(0, 2)} />
      </div>
    </Sample>
  </>
)

const Marks = () => (
  <>
    <Sample title="Moments on a clock">
      <TimeDots
        label="Moments on a clock"
        format={clock}
        few="games"
        marks={[
          { key: 'team', name: 'This team', look: 'bg-bar' },
          { key: 'league', name: 'League', look: LEAGUE_DOT },
        ]}
        rows={[
          { key: 'one', label: 'First moment', at: 340, league: 372, few: false },
          { key: 'two', label: 'Second moment', at: 705, league: 660, few: false },
          { key: 'few', label: 'Few games', at: 900, league: 960, few: true },
        ].map(({ at, league, ...r }) => ({
          ...r,
          value: clock(at),
          dots: [
            { key: 'league', seconds: league },
            { key: 'team', seconds: at },
          ],
          tip: tip(r.label, clock(at), `League ${clock(league)}`),
        }))}
      />
    </Sample>
    <Sample title="Coloured cells">
      <Table>
        <thead>
          <tr>
            {['How often', 'Better', 'Worse', 'Few', 'One count'].map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <HeatCell share={share(24, 40)} depth={1} />
            </td>
            <td>
              <HeatCell share={share(24, 40)} depth={0.6} heat={Heat.better} />
            </td>
            <td>
              <HeatCell share={share(12, 40)} depth={0.6} heat={Heat.worse} />
            </td>
            <td>
              <HeatCell share={share(2, 5)} />
            </td>
            <td>
              <HeatCell share={share(9, 40)} depth={0.7} sm />
            </td>
          </tr>
        </tbody>
      </Table>
    </Sample>
    <Sample title="Icons with a share">
      <IconShares
        label="Icons with a share"
        items={ICONS.map((Icon, i) => ({
          key: String(i),
          icon: <Icon aria-hidden className="size-10 rounded-sm bg-raised p-2" />,
          name: `Icon ${i + 1}`,
          share: share(20 - i * 7, 40),
          league: LEAGUE,
          tip: tip(`Icon ${i + 1}`, `${20 - i * 7}/40 games`),
        }))}
      />
    </Sample>
    <Sample title="Heatmap">
      <HeatLegend most="12 games" />
    </Sample>
  </>
)

/** Every way to draw a number: one look per job, the same in both apps. */
export const WidgetSamples = () => (
  <div className="mt-(--g) grid grid-cols-[minmax(0,1fr)] gap-(--g) xl:grid-cols-2 xl:[&>*:last-child:nth-child(odd)]:col-span-2">
    <Shares />
    <Pictures />
    <Gaps />
    <Steps />
    <Marks />
    <Clicks />
  </div>
)
