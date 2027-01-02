import { useState } from 'react'
import { Shield } from 'lucide-react'
import type { HistorySeries } from '@/api/generated'
import { LastMatches } from '@/components/dash/last-matches'
import { MeetingCard } from '@/components/history/meeting-card'
import { BarList } from '@/components/shared/charts/bars'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { type Call, CallCards, pictured } from '@/components/shared/cards/call-cards'
import { GoLink, GoPicture, GoSign } from '@/components/shared/layout/go'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { IconShares } from '@/components/shared/charts/icon-shares'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { PixelPicture } from '@/components/shared/pictures/pixel-picture'
import { Flag } from '@/components/shared/pictures/player-flag'
import { Mirror } from '@/components/shared/charts/mirror'
import { Plot } from '@/components/shared/charts/plot'
import { WonRate } from '@/components/shared/charts/won-rate'
import { Button } from '@/components/ui/button'
import { APP } from '@/lib/game/app'
import { flagOf } from '@/lib/game/flags'
import { percentText, unitOf, xOfN } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'
import { HERO, MARKS, photo, picture, ROWS, UNIT } from '@/components/design/sample'
import { MET, NOT_DRAWN } from '@/components/design/game-lists'
import { LEAGUE, TEAMS, useShare } from './share-samples'
import { Spec, useSampleState } from '@/components/design/spec'

const COUNTS = [
  { name: 'First', look: 'bg-chart-1' },
  { name: 'Second', look: 'bg-chart-2' },
  { name: 'Third', look: 'bg-chart-5' },
]

const TILE = 'relative rounded-md bg-raised p-3 font-mono text-section font-semibold'

function Upright() {
  const share = useShare()
  const few = useSampleState() === 'few'
  const count = (n: number) => (few ? Math.round(n / 6) : n)
  return (
    <Spec
      mark={MARKS[1]}
      title="Which one has the most?"
      part="Plot, WonRate, Flag"
      use="Up to three counts a thing. The dark part was lost, under the name how often won."
      needs
    >
      <Plot
        label="Counts side by side"
        bars={COUNTS}
        note="Dark: lost"
        items={ROWS.slice(0, 4).map((r, i) => {
          const values = [count(r.own[0]), count(r.own[0] - 4 - i), count(4 + i)]
          const won = share(Math.round(r.own[0] / 2), r.own[0])
          return {
            key: r.name,
            values,
            onTop: values.map((v) => Math.round(v / 3)),
            tip: { title: r.name, count: `${count(r.own[1])} games` },
            barTips: COUNTS.map((c, bar) =>
              shareCard(c.name, { count: values[bar]!, total: count(r.own[1]) }, { unit: 'games' }),
            ),
            noteTip: shareCard('Won', won, { unit: 'games', league: LEAGUE }),
            picture: picture(r.name, 40, 'rounded-full'),
            name: (
              <>
                <Flag src={flagOf('dk')} name="Denmark" className="mr-1.5" />
                {r.name}
              </>
            ),
            note: <WonRate won={won} league={LEAGUE} />,
          }
        })}
      />
    </Spec>
  )
}

function Against() {
  const share = useShare()
  return (
    <Spec title="What pulls each way?" part="Mirror" use="One share to the left, one to the right.">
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
    </Spec>
  )
}

function Tiles() {
  const share = useShare()
  const [tile, setTile] = useState(true)
  return (
    <Spec
      mark={MARKS[2]}
      title="A thing as its picture"
      part="PhotoTile"
      use="Its name and one share on its own art. A line above the name says who."
    >
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2">
        {ROWS.slice(0, 3).map((r, i) => (
          <li key={r.name}>
            <PhotoTile
              art={photo(r.name)}
              above={['First', 'Second', 'Third'][i]}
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
    </Spec>
  )
}

function Icons() {
  const share = useShare()
  return (
    <Spec
      title="Pictures with a share"
      part="IconShares"
      use="The picture, a thin bar and the share."
    >
      <IconShares
        label="Pictures with a share"
        items={ROWS.map((r) => ({
          key: r.name,
          name: r.name,
          icon: picture(r.name, 40),
          share: share(r.own[0], r.own[1]),
          tip: shareCard(r.name, share(r.own[0], r.own[1]), {
            unit: UNIT,
            league: LEAGUE,
          }),
        }))}
      />
    </Spec>
  )
}

function call(id: string, title: string, count: number, src: string): Call {
  const own = { count, total: 48 }
  return {
    ...pictured(src),
    id,
    page: TEAMS,
    title,
    value: percentText(own),
    league: 'league 43%',
    share: own,
    sample: xOfN(own, 'games'),
    test: <HoldsUp row={{ kind: 'win_estimate', result: 'holds_up' }} />,
  }
}

function Calls() {
  const src = HERO.ground ?? ''
  return (
    <Spec
      mark={MARKS[2]}
      title="Where do they differ?"
      part="CallCards"
      use="Up to three picture cards, one a group. A card with more calls turns by itself."
      needs
    >
      <CallCards
        groups={[
          {
            name: 'First group',
            calls: [call('a', 'They open this way', 29, src)],
          },
          {
            name: 'Second group',
            calls: [call('b', 'They go here first', 35, src), call('c', 'They wait here', 26, src)],
          },
          {
            name: 'Third group',
            calls: [call('d', 'They leave it late', 15, src)],
          },
        ]}
      />
    </Spec>
  )
}

const MATCHES = [...'wwlwwlwl'].map((r, i) => ({
  key: `sample-${i}`,
  opponent: i % 2 ? 'Atlas' : 'cloud9',
  score: { count: r === 'w' ? 2 : 1, total: 3 },
  won: r === 'w',
  date: `2026-08-${String(17 - i).padStart(2, '0')}`,
  event: 'Example event',
  games: [],
})) as unknown as HistorySeries[]

function Past() {
  const state = useSampleState()
  const [open, setOpen] = useState<string>(MATCHES[0]!.key)
  if (state === 'loading' || state === 'none')
    return (
      <Spec title="Last matches" part="LastMatches, MatchRow" use="The latest series." needs>
        {null}
      </Spec>
    )
  return (
    <LastMatches
      mark={MARKS[1]}
      matches={MATCHES}
      open={open}
      onOpen={setOpen}
      lead="LastMatches, MatchRow. Squares for the last ten, a row for each series."
    />
  )
}

const MEETINGS = MET.map((games, i) => {
  const count = games.filter((g) => g.won).length
  return {
    key: `sample-meeting-${i}`,
    opponent: 'Atlas',
    games,
    score: { count, total: games.length },
    won: 2 * count > games.length,
    date: `2026-08-${17 - 7 * i}`,
    event: 'Example event',
  }
}) as unknown as HistorySeries[]

const Meetings = () => (
  <Spec
    title="How did they meet before?"
    part="MeetingCard"
    use={`A match of the two teams on the picture of its first ${unitOf(1, APP.unit)}, a square for each one.`}
    needs
  >
    <ul className="grid gap-1.5 @lg:grid-cols-2">
      {MEETINGS.map((s) => (
        <li key={s.key}>
          <MeetingCard s={s} team="cloud9" />
        </li>
      ))}
    </ul>
  </Spec>
)

const Pixels = () => (
  <Spec
    title="A picture as pixels"
    part="PixelPicture"
    use="Ground under data. Only under a map and on the head of a page; its edge scatters into squares."
  >
    <PixelPicture
      src={HERO.ground ?? ''}
      pixels={96}
      className="aspect-video w-full rounded-md object-cover scatter-r"
    />
  </Spec>
)

type ClicksProps = { plain?: boolean }

function Clicks({ plain }: ClicksProps) {
  const share = useShare()
  const items = [
    { key: 'one', label: 'First measure', share: share(24, 40), ref: LEAGUE },
    { key: 'two', label: 'Second measure', share: share(12, 40), ref: LEAGUE },
  ]
  if (plain)
    return (
      <Spec title="Only to read" part="BarList" use="No sign, nothing to press.">
        <div className="grid gap-4">
          <p>A name in a sentence</p>
          <div className={TILE}>A card</div>
          <Shield aria-hidden className="size-10 rounded-sm bg-raised p-2" />
          <BarList unit="games" items={items} />
        </div>
      </Spec>
    )
  return (
    <Spec
      title="Opens a page"
      part="GoLink, GoSign, GoPicture"
      use="Each kind of thing that opens a page has one sign."
    >
      <div className="grid gap-4">
        <p>
          <GoLink go={TEAMS}>A name</GoLink> in a sentence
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
        <BarList unit="games" items={items.map((b) => ({ ...b, link: TEAMS }))} />
      </div>
    </Spec>
  )
}

export const PictureSamples = () => (
  <Bento page="design-pictures">
    <Tile id="plot" span={NOT_DRAWN.includes('Mirror') ? 12 : 6}>
      <Upright />
    </Tile>
    {!NOT_DRAWN.includes('Mirror') && (
      <Tile id="mirror" span={6}>
        <Against />
      </Tile>
    )}
    <Tile id="photo" span={12}>
      <Tiles />
    </Tile>
    <Tile id="calls" span={12}>
      <Calls />
    </Tile>
    <Tile id="past" span={4} tall>
      <Past />
    </Tile>
    <Tile id="opens" span={4}>
      <Clicks />
    </Tile>
    <Tile id="reads" span={4}>
      <Clicks plain />
    </Tile>
    <Tile id="icons" span={8}>
      <Icons />
    </Tile>
    <Tile id="pixels" span={4}>
      <Pixels />
    </Tile>
    <Tile id="meetings" span={12}>
      <Meetings />
    </Tile>
  </Bento>
)
