import { useState } from 'react'
import { BarList, PairBars } from '@/components/shared/charts/bars'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { GapList } from '@/components/shared/charts/gap-list'
import { withLeague } from '@/components/shared/pictures/league'
import { Seg } from '@/components/shared/layout/block'
import { SplitRing } from '@/components/shared/charts/ring'
import { ShareColumns } from '@/components/shared/charts/share-columns'
import { SquareLines, Squares } from '@/components/shared/charts/squares'
import { TrendLine } from '@/components/shared/charts/trend'
import { Stat, Stats } from '@/components/shared/cards/stat'
import type { Go } from '@/lib/nav/go'
import { type GlyphName, GLYPHS } from '@/lib/game/glyphs'
import { valueCard } from '@/lib/stats/tip-cards'
import { MARKS, picture, ROWS, SIDES, UNIT } from '@/components/design/sample'
import { NOT_DRAWN } from '@/components/design/game-lists'
import { Spec, useSample, useSampleState } from '@/components/design/spec'

export const LEAGUE = { count: 210, total: 420 }

export const TEAMS: Go = { to: '/teams' }

const SIGNS = Object.keys(GLYPHS) as GlyphName[]

export function useShare() {
  const of = useSample()
  return (count: number, total: number) => of([count, total])
}

function useBars() {
  const share = useShare()
  return [
    { key: 'one', label: 'First measure', share: share(24, 40), ref: LEAGUE },
    {
      key: 'two',
      label: 'Second measure',
      share: share(12, 40),
      ref: { count: 160, total: 420 },
    },
    {
      key: 'few',
      label: 'Few games',
      share: share(2, 5),
      ref: LEAGUE,
    },
    { key: 'none', label: 'No games', share: { count: 0, total: 0 } },
  ]
}

const PARTS = [
  { key: 'a', name: 'Part one', count: 18, look: 'text-chart-1', league: 160 },
  { key: 'b', name: 'Part two', count: 14, look: 'text-chart-2', league: 160 },
  { key: 'c', name: 'The rest', count: 8, look: 'text-chart-5', league: 100 },
]

function Numbers() {
  const share = useShare()
  const none = useSampleState() === 'none'
  return (
    <Spec
      title="What are the main numbers?"
      part="Stat, Stats"
      use="One share each, with the league beside it."
    >
      <Stats label="Main numbers">
        <Stat mark={SIGNS[0]} label="First measure" share={share(24, 40)} league={LEAGUE} />
        <Stat mark={SIGNS[1]} label="Second measure" share={share(12, 40)} league={LEAGUE} />
        <Stat label="Few games" share={share(2, 5)} league={LEAGUE} />
        <Stat
          label="With a line under it"
          share={share(29, 48)}
          note={none ? undefined : withLeague('At 2:10 league 2:30')}
        />
      </Stats>
    </Spec>
  )
}

function Totals() {
  const [side, setSide] = useState('both')
  const [picked, setPicked] = useState<string>()
  const bars = useBars()
  return (
    <Spec
      title="How often, against the league?"
      part="BarList"
      use="A share a row. Press a row to filter."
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
    </Spec>
  )
}

function Stacked() {
  const share = useShare()
  return (
    <Spec
      title="Rows in a narrow place"
      part="BarList stacked"
      use="The name and the number over the bar."
    >
      <BarList
        stacked
        unit="games"
        items={ROWS.slice(0, 4).map((r) => ({
          key: r.name,
          label: r.name,
          icon: picture(r.name, 28),
          share: share(r.own[0], r.own[1]),
          ref: LEAGUE,
        }))}
      />
    </Spec>
  )
}

function Wide() {
  const bars = useBars()
  return (
    <Spec
      title="Rows with long names"
      part="BarList wide"
      use="A wider first column, for a sentence as a name."
    >
      <BarList
        wide
        unit="games"
        items={[
          ...bars.slice(0, 2).map((b) => ({
            ...b,
            label: `${b.label} with a name of many words`,
            test: {
              row: {
                kind: 'win_estimate' as const,
                result: 'holds_up' as const,
              },
            },
          })),
          {
            ...bars[2]!,
            key: 'noted',
            label: 'With a line under it',
            note: 'Since June',
          },
          {
            ...bars[0]!,
            key: 'linked',
            label: 'Opens a page',
            link: TEAMS,
          },
        ]}
      />
    </Spec>
  )
}

function Pairs() {
  const share = useShare()
  return (
    <Spec
      title="How do the two sides compare?"
      part="PairBars"
      use="Two shares a row, one bar each."
    >
      <PairBars
        unit="games"
        names={[...SIDES]}
        items={ROWS.slice(0, 3).map((r) => ({
          key: r.name,
          label: r.name,
          a: share(r.own[0], r.own[1]),
          b: share(r.other[0], r.other[1]),
        }))}
      />
    </Spec>
  )
}

function LeagueGaps() {
  const few = useSampleState() === 'few'
  return (
    <Spec
      title="More or less than the league?"
      part="GapList"
      use="A gap to the league. The league is the line in the middle."
      needs
    >
      <GapList
        items={[
          { key: 'more', label: 'More', value: 9.2, league: 8 },
          { key: 'less', label: 'Less', value: 7.6, league: 8 },
          {
            key: 'few',
            label: 'Few games',
            value: 8.8,
            league: 8,
            small: true,
          },
        ].map((x) => {
          const small = few || x.small
          const games = small ? '5 games' : '40 games'
          return {
            ...x,
            text: x.value.toFixed(1),
            leagueText: '8.0',
            small,
            games,
            tip: valueCard(x.label, x.value, {
              league: 8,
              text: (v) => v.toFixed(1),
              count: games,
              few: small,
              unit: 'games',
            }),
          }
        })}
      />
    </Spec>
  )
}

function OneRing() {
  const share = useShare()
  const [ring, setRing] = useState(true)
  return (
    <Spec
      mark={MARKS[2]}
      title="The one share it is about"
      part="Squares, SquareLines"
      use="Five squares, one for every 20%. The last one fills in part. The line on the bar is the league."
    >
      <div className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-4">
        <Squares label="Won" share={share(29, 48)} unit={UNIT} league={share(500, 1000)} />
        <Squares label="Few games" share={share(3, 6)} unit="games" />
        <Squares
          label="To choose"
          share={share(17, 48)}
          unit={UNIT}
          on={ring}
          onPick={() => setRing(!ring)}
        />
      </div>
      <div className="mt-6">
        <SquareLines
          label="A few shares"
          unit={UNIT}
          items={[8, 16, 29].map((count) => ({
            key: String(count),
            label: `${count} won`,
            share: share(count, 48),
          }))}
        />
      </div>
    </Spec>
  )
}

const EVENTS = [18, 24, 22, 29, 31]

function Upright() {
  const share = useShare()
  return (
    <Spec
      title="A few shares side by side"
      part="ShareColumns"
      use="Up to seven names, each with its picture. The number is over the bar."
    >
      <ShareColumns
        label="Shares side by side"
        unit="games"
        bars={[
          { name: SIDES[0], look: 'bg-chart-1' },
          { name: SIDES[1], look: 'bg-chart-2' },
        ]}
        items={ROWS.slice(0, 4).map((r) => ({
          key: r.name,
          name: r.name,
          picture: picture(r.name, 28),
          shares: [share(r.own[0], r.own[1]), share(r.other[0], r.other[1])],
        }))}
      />
    </Spec>
  )
}

function Trends() {
  const few = useSampleState() !== 'ready'
  return (
    <Spec
      title="Is it going up or down?"
      part="TrendLine"
      use="Beside a number, in its colour: event by event."
    >
      <div className="flex h-full flex-wrap items-center justify-around gap-4">
        <span className="flex w-20 text-accent-text">
          <TrendLine values={few ? [] : EVENTS} />
        </span>
      </div>
    </Spec>
  )
}

function Split() {
  const few = useSampleState() === 'few'
  return (
    <Spec
      title="The parts of one whole"
      part="SplitRing"
      use="Up to four parts, each with its number and the league."
      needs
    >
      <SplitRing
        label="All"
        unit="games"
        parts={PARTS.map(({ count, league, ...p }, i) => ({
          ...p,
          share: {
            count: few ? [2, 2, 1][i]! : count,
            total: few ? 5 : 40,
          },
          league: { count: league, total: 420 },
        }))}
      />
    </Spec>
  )
}

export const ShareSamples = () => (
  <Bento page="design-shares">
    <Tile id="numbers" span={6}>
      <Numbers />
    </Tile>
    <Tile id="totals" span={6}>
      <Totals />
    </Tile>
    <Tile id="stacked" span={4}>
      <Stacked />
    </Tile>
    <Tile id="wide" span={8}>
      <Wide />
    </Tile>
    <Tile id="upright" span={8}>
      <Upright />
    </Tile>
    <Tile id="trends" span={4}>
      <Trends />
    </Tile>
    <Tile id="pair" span={NOT_DRAWN.includes('GapList') ? 12 : 6}>
      <Pairs />
    </Tile>
    {!NOT_DRAWN.includes('GapList') && (
      <Tile id="gaps" span={6}>
        <LeagueGaps />
      </Tile>
    )}
    <Tile id="ring" span={NOT_DRAWN.includes('SplitRing') ? 12 : 6}>
      <OneRing />
    </Tile>
    {!NOT_DRAWN.includes('SplitRing') && (
      <Tile id="split" span={6}>
        <Split />
      </Tile>
    )}
  </Bento>
)
