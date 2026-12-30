import { type ReactNode, useState } from 'react'
import type { HistorySeries } from '@/api/generated'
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
import { Block, Note, Seg, SubHead } from '@/components/shared/layout'
import { MatchRow } from '@/components/history/match-row'
import { Skeleton } from '@/components/ui/skeleton'
import { PhotoTile } from '@/components/shared/photo-tile'
import { Mirror, Plot, Ring, SplitRing } from '@/components/shared/plots'
import { Stack } from '@/components/shared/stack'
import { Stat, Stats } from '@/components/shared/stat'
import { TimeDots } from '@/components/shared/time-dots'
import { ChartKind } from '@/lib/stats/tip'
import { Hint } from '@/components/shared/hint'
import { Button } from '@/components/ui/button'
import { Table } from '@/components/ui/table'
import type { Go } from '@/lib/nav/go'
import { type GlyphName, GLYPHS } from '@/lib/game/glyphs'
import { scaleTo } from '@/lib/stats/scale'
import { tip } from '@/lib/stats/tip'
import { partsCard, shareCard, valueCard } from '@/lib/stats/tip-cards'
import { MARKS, photo, picture, ROWS } from './sample'
import { useSample, useSampleState } from './spec'
import { signedText } from '@/lib/text/units'

const LEAGUE = { count: 210, total: 420 }

const TEAMS: Go = { to: '/teams' }

const MATCH = {
  key: 'sample',
  opponent: 'cloud9',
  score: { count: 2, total: 3 },
  won: true,
  date: '2026-08-17',
  event: 'Example event',
} as unknown as HistorySeries

function useShare() {
  const of = useSample()
  return (count: number, total: number) => of([count, total])
}

const SIGNS = Object.keys(GLYPHS) as GlyphName[]

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

function useBars() {
  const share = useShare()
  return [
    { key: 'one', label: 'First measure', share: share(24, 40), ref: LEAGUE },
    { key: 'two', label: 'Second measure', share: share(12, 40), ref: { count: 160, total: 420 } },
    { key: 'few', label: 'Few games', share: { count: 2, total: 5 }, ref: LEAGUE },
    { key: 'none', label: 'No games', share: { count: 0, total: 0 } },
  ]
}

const PARTS = [
  { key: 'a', count: 18, fill: 'bg-chart-1 text-primary-foreground', text: '45%' },
  { key: 'b', count: 14, fill: 'bg-chart-2 text-background', text: '35%' },
  { key: 'c', count: 8, fill: 'bg-chart-5 text-background', text: '20%' },
]

const PART_NAMES = ['Part one', 'Part two', 'The rest']
const PART_LOOKS = ['text-chart-1', 'text-chart-2', 'text-chart-5']

const ICONS = [CircleDot, Clock, Shield]

const PART_FILLS = ['bg-chart-1', 'bg-chart-2', 'bg-chart-5']

const splitOf = (value: number) => [
  { key: 'First', value: Math.ceil(value / 2), fill: 'bg-chart-1' },
  { key: 'Second', value: Math.floor(value / 2), fill: 'bg-chart-2' },
]

const amountText = (v: number) => `${v.toLocaleString('en-US')} credits`

const AMOUNTS = [3, 7, 12, 9, 14, 6, 10, 8]

const MINUTES = Array.from({ length: 30 }, (_, i) => 6 + ((i * 7) % 11))

type SampleProps = {
  title: string
  mark?: GlyphName
  controls?: ReactNode
  needs?: boolean
  children: ReactNode
}

function Sample({ title, mark = MARKS[0], controls, needs, children }: SampleProps) {
  const state = useSampleState()
  return (
    <Block mark={mark} title={title} lead="" sub="" controls={controls}>
      {state === 'loading' ? (
        <Skeleton aria-label="Loading" className="h-40" />
      ) : needs && state === 'none' ? (
        <Note>Left out when there are no games.</Note>
      ) : (
        children
      )}
    </Block>
  )
}

function Shares() {
  const [side, setSide] = useState('both')
  const [picked, setPicked] = useState<string>()
  const share = useShare()
  const bars = useBars()
  const none = useSampleState() === 'none'
  return (
    <>
      <Sample title="Main numbers">
        <Stats label="Main numbers">
          <Stat mark={SIGNS[0]} label="First measure" share={share(24, 40)} league={LEAGUE} />
          <Stat mark={SIGNS[1]} label="Second measure" share={share(12, 40)} league={LEAGUE} />
          <Stat label="Few games" share={share(2, 5)} league={LEAGUE} />
          <Stat
            label="A count"
            value={none ? '—' : '8.4'}
            sample={none ? 'no games' : '40 games'}
          />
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
          items={bars}
          unit="games"
          hl={picked}
          onPick={(k) => setPicked(k === picked ? undefined : k)}
        />
      </Sample>
    </>
  )
}

const COUNTS = [
  { name: 'First', look: 'bg-chart-1' },
  { name: 'Second', look: 'bg-chart-2' },
  { name: 'The rest', look: 'bg-chart-5' },
]

function Pictures() {
  const share = useShare()
  const few = useSampleState() === 'few'
  const [ring, setRing] = useState(true)
  const [tile, setTile] = useState(true)
  const count = (n: number) => (few ? Math.round(n / 6) : n)
  return (
    <>
      <Sample title="Counts side by side" mark={MARKS[1]} needs>
        <Plot
          label="Counts side by side"
          bars={COUNTS}
          note="Number of games"
          items={ROWS.map((r, i) => ({
            key: r.name,
            values: [count(r.own[0]), count(r.own[0] - 4 - i), count(4 + i)],
            tip: {
              title: r.name,
              sub: `${count(r.own[1])} games`,
              picture: picture(r.name, 36, 'rounded-full'),
              chart: {
                kind: ChartKind.bars,
                bars: COUNTS.map((c, bar) => {
                  const n = [count(r.own[0]), count(r.own[0] - 4 - i), count(4 + i)][bar]!
                  return { ...c, part: (100 * n) / count(r.own[1]), value: String(n) }
                }),
              },
            },
            picture: picture(r.name, 40, 'rounded-full'),
            name: r.name,
            note: `${count(r.own[0])}/${few ? 5 : r.own[1]}`,
          }))}
        />
      </Sample>
      <Sample title="For and against" mark={MARKS[0]}>
        <Mirror
          label="For and against"
          names={['Against them', 'By them']}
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
        <div className="grid h-full grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] place-items-center gap-4">
          <Ring label="Won" share={share(29, 48)} unit="games" league={share(500, 1000)} />
          <Ring label="Few games" share={{ count: 3, total: 6 }} unit="games" />
          <Ring
            label="To choose"
            share={share(17, 48)}
            unit="games"
            on={ring}
            onPick={() => setRing(!ring)}
          />
        </div>
      </Sample>
      <Sample title="A thing as its picture" mark={MARKS[2]}>
        <ul className="grid h-full grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2">
          {ROWS.slice(0, 3).map((r, i) => (
            <li key={r.name}>
              <PhotoTile
                art={photo(r.name)}
                name={r.name}
                note={['Opens a page', 'To choose', 'A plain number'][i]}
                share={i < 2 ? share(r.own[0], r.own[1]) : undefined}
                value={i < 2 ? undefined : '12:24'}
                bar
                go={i === 0 ? TEAMS : undefined}
                onPick={i === 1 ? () => setTile(!tile) : undefined}
                on={i === 1 && tile}
                className="min-h-44"
              />
            </li>
          ))}
        </ul>
      </Sample>
      <Sample title="A past match" mark={MARKS[1]} needs>
        <div className="grid gap-2">
          <MatchRow s={MATCH} go={TEAMS} />
          <MatchRow s={MATCH} onPick={() => setTile(!tile)} on={tile} />
        </div>
      </Sample>
      <Sample title="Who has the most of it?" mark={MARKS[3]} needs>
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
                      {count(n)}
                      <Dashes part={n / [31, 30, 54][i]!} />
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
}

function Gaps() {
  const bars = useBars()
  const few = useSampleState() === 'few'
  return (
    <>
      <Sample title="Two shares">
        <PairBars
          unit="games"
          names={['This team', 'League']}
          items={bars.slice(0, 3).map(({ key, label, share: a }) => ({
            key,
            label,
            a,
            b: LEAGUE,
          }))}
        />
      </Sample>
      <Sample title="Gap to the league" needs>
        <GapList
          items={[
            { key: 'more', label: 'More', value: 9.2, league: 8, text: '9.2' },
            { key: 'less', label: 'Less', value: 7.6, league: 8, text: '7.6' },
            { key: 'few', label: 'Few games', value: 8.8, league: 8, text: '8.8', small: true },
          ].map((x) => ({
            ...x,
            leagueText: '8.0',
            small: few || x.small,
            games: few || x.small ? '5 games' : '40 games',
            tip: valueCard(x.label, x.value, {
              league: 8,
              text: (v) => v.toFixed(1),
              count: few || x.small ? '5 games' : '40 games',
              few: few || x.small,
              unit: 'games',
            }),
          }))}
        />
      </Sample>
      <Sample title="Gap over steps" needs>
        <GapChart
          least={1000}
          axis="Step"
          few="games"
          steps={[200, 900, -400, -1200, 300, 1500].map((gap, i) => ({
            key: String(i),
            label: i + 1,
            gap,
            few: few || i === 5,
            text: signedText(gap),
            tip: valueCard(`Step ${i + 1}`, 4000 + gap, {
              league: 4000,
              text: amountText,
              count: few || i === 5 ? '5 games' : '40 games',
              few: few || i === 5,
              unit: 'games',
            }),
          }))}
        />
      </Sample>
    </>
  )
}

function Steps() {
  const few = useSampleState() === 'few'
  const parts = few ? PARTS.map((p, i) => ({ ...p, count: [2, 2, 1][i]! })) : PARTS
  const total = few ? 5 : 40
  return (
    <>
      <Sample title="The parts of one whole" needs>
        <SplitRing
          label="All"
          unit="games"
          parts={parts.map(({ key, count }, i) => ({
            key,
            name: PART_NAMES[i]!,
            share: { count, total },
            league: { count: [160, 160, 100][i]!, total: 420 },
            look: PART_LOOKS[i]!,
          }))}
        />
      </Sample>
      <Sample title="Parts of a whole, in a row" needs>
        <Legend items={PARTS.map((p, i) => ({ name: PART_NAMES[i], look: p.fill }))} />
        <Stack
          parts={parts.map((p, at) => ({
            ...p,
            tip: partsCard(
              PART_NAMES[at]!,
              parts.map((x, i) => ({
                name: PART_NAMES[i]!,
                size: x.count,
                value: x.text,
                look: PART_FILLS[i],
              })),
              { at, total, value: p.text, count: `${p.count}/${total} games`, few, unit: 'games' },
            ),
          }))}
          total={total}
          few={few}
        />
      </Sample>
      <Sample title="Amount per step" needs>
        <Columns
          label="Amount per step"
          scale={scaleTo(Math.max(...AMOUNTS))}
          steps={AMOUNTS.map((value, i) => ({
            key: String(i),
            parts: splitOf(value),
            few,
            tip: partsCard(
              `Step ${i + 1}`,
              splitOf(value).map((p) => ({
                name: p.key,
                size: p.value,
                value: String(p.value),
                look: p.fill,
              })),
              { value: String(value), count: 'in all', few, unit: 'games' },
            ),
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
}

const TILE = 'relative rounded-md bg-raised p-3 font-mono text-section font-semibold'

function Clicks() {
  const bars = useBars()
  return (
    <>
      <Sample title="Opens a page">
        <div className="grid gap-4">
          <p>
            <GoLink go={TEAMS}>A name</GoLink> in a sentence, and a word with{' '}
            <Hint tip="The note behind the word.">a note</Hint>
          </p>
          <div className={TILE}>
            <GoLink go={TEAMS} whole>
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
          <BarList unit="games" items={bars.slice(0, 2).map((b) => ({ ...b, link: TEAMS }))} />
        </div>
      </Sample>
      <Sample title="Only to read">
        <div className="grid gap-4">
          <p>A name in a sentence</p>
          <div className={TILE}>A card</div>
          <Shield aria-hidden className="size-10 rounded-sm bg-raised p-2" />
          <BarList unit="games" items={bars.slice(0, 2)} />
        </div>
      </Sample>
    </>
  )
}

function Marks() {
  const share = useShare()
  const few = useSampleState() === 'few'
  return (
    <>
      <Sample title="Moments on a clock" needs>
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
            few: few || r.few,
            tip: valueCard(r.label, at, {
              league,
              text: clock,
              count: few || r.few ? '5 games' : '40 games',
              few: few || r.few,
              unit: 'games',
            }),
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
                <HeatCell
                  share={share(24, 40)}
                  depth={1}
                  tip={shareCard('How often', share(24, 40), { unit: 'games' })}
                />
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
            tip: shareCard(`Icon ${i + 1}`, share(20 - i * 7, 40), {
              unit: 'games',
              league: LEAGUE,
            }),
          }))}
        />
      </Sample>
      <Sample title="Heatmap" needs>
        <HeatLegend most={few ? '3 games' : '12 games'} />
      </Sample>
    </>
  )
}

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
