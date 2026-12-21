import type { Spot, UtilityLayer } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { AbilityIcon } from '@/components/shared/icons'
import { Block, Note } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { useTop } from '@/hooks/use-top'
import { abilityTitle } from '@/lib/map/layer'
import { capitalise, sideWord } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const byRounds = (a: Spot, b: Spot) => b.rounds.count - a.rounds.count
const spotKey = (s: Spot) => `${s.side}|${s.cell}|${s.ability}`
const row = 'flex items-center gap-2 py-2'

function SpotName({ s }: { s: Spot }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate">
        {abilityTitle(s.ability)} at {s.callout || 'a spot'}
      </span>
      <span className="block text-caption text-faint">
        {capitalise(s.agent)}, on {sideWord(s.side)}
      </span>
    </span>
  )
}

// Set-up habits one player always casts: the backend names them only when one handle made every
// cast there, on 4+ maps.
export function OwnersBlock({ spots }: { spots: Spot[] }) {
  const owned = useTop(spots.filter((s) => s.owner).sort(byRounds), 5)
  return (
    <Block
      title="Who always sets it up?"
      sub="Set-up spots one player casts every time: on 4 or more maps, 8 in 10 of them or more, most casts in the first 10 s. Rounds with the cast, out of their rounds on that side."
    >
      {owned.rows.length === 0 ? (
        <Note>No spot here is always cast by the same player.</Note>
      ) : (
        <ul className="divide-y divide-border">
          {owned.rows.map((s) => (
            <li key={spotKey(s)} className={row}>
              <AbilityIcon ability={s.ability} size={24} />
              <SpotName s={s} />
              <span className="flex shrink-0 items-center gap-1.5 font-medium">
                <PlayerFlag handle={s.owner} />
                {s.owner}
              </span>
              <Share share={s.rounds} unit="rounds" compact />
            </li>
          ))}
        </ul>
      )}
      {owned.toggle}
    </Block>
  )
}

// How much of a spot one series carries: a habit spread over many matches, or one match's plan.
export function SpreadBlock({ spots }: { spots: Spot[] }) {
  const tested = spots.filter((s) => s.concentration).sort(byRounds)
  const leaning = tested.filter((s) => s.concentration?.warn)
  const top = useTop(tested, 5)
  return (
    <Block
      title="A habit, or one match?"
      sub="For spots with 6 or more rounds from 3 or more series: the rounds the busiest series gave, out of all the spot's rounds. A spot is marked when one series gives more than half its rounds, or fewer than 4 rounds from 2 series are left without it."
    >
      {tested.length === 0 ? (
        <Note>No spot here has 6 or more rounds from 3 or more series.</Note>
      ) : (
        <>
          <p className="mb-2">
            {leaning.length === 0
              ? `All ${tested.length} spots are spread over several series.`
              : `${leaning.length} of ${tested.length} spots lean on one series.`}
          </p>
          <ul className="divide-y divide-border">
            {top.rows.map((s) => {
              const c = s.concentration!
              return (
                <li key={spotKey(s)} className={row}>
                  <AbilityIcon ability={s.ability} size={24} />
                  <SpotName s={s} />
                  <span
                    className={cn(
                      'shrink-0 rounded-sm border px-1.5 text-caption',
                      c.warn
                        ? 'border-brand text-accent-text'
                        : 'border-border text-muted-foreground',
                    )}
                  >
                    {c.warn ? 'Mostly one series' : 'Spread out'}
                  </span>
                  <Share share={c.top} unit="rounds" compact />
                </li>
              )
            })}
          </ul>
        </>
      )}
      {top.toggle}
    </Block>
  )
}

const window = (start: number, end: number) =>
  end >= 100 ? `${start} s and later` : `${start}–${end} s`

// Rounds where two or more smokes go out in one window: a full execute or a heavy retake.
export function SmokeStackBlock({ layer }: { layer: UtilityLayer }) {
  const rows = (layer.by_time ?? []).filter((t) => t.kind === 'smoke' && t.rounds_two_plus)
  return (
    <Block
      title="When do they stack smokes?"
      sub="Rounds with 2 or more smokes cast in the window, out of their rounds on the map; the tick marks the rounds with any smoke in it."
    >
      {rows.length === 0 ? (
        <Note>No smoke by time for this filter.</Note>
      ) : (
        <BarList
          refName="any smoke"
          items={rows.map((t) => ({
            key: `${t.start}`,
            label: window(t.start, t.end),
            share: t.rounds_two_plus!,
            ref: t.rounds_with,
          }))}
        />
      )}
    </Block>
  )
}
