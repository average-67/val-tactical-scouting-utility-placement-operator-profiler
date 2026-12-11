import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useSpots } from '@/api/generated'
import type { Spot } from '@/api/generated'
import { AgentIcon } from '@/components/scout/agent-icon'
import { Minimap } from '@/components/scout/minimap'
import { MapSelect, useMapOrDefault } from '@/components/scout/pickers'
import { RateText } from '@/components/scout/rate'
import { Section } from '@/components/scout/section'
import { PageHead } from '@/components/scout/shell'
import { abilityTitle } from '@/lib/layer'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/spots')({ component: Spots })

const SIDES = [
  ['both', 'Both sides'],
  ['attacker', 'Attack'],
  ['defender', 'Defence'],
] as const
const LIMIT = 12
const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())
const share = (s: Spot) => (s.rounds.n ? s.rounds.x / s.rounds.n : 0)

function Spots() {
  const { team, window, map: mapParam } = Route.useSearch()
  const map = useMapOrDefault(team, window, mapParam)
  const q = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!map } as never })
  const [side, setSide] = useState<'both' | 'attacker' | 'defender'>('both')
  const [theirs, setTheirs] = useState(false)
  const [hover, setHover] = useState<number>()
  const [all, setAll] = useState(false)
  const d = q.data?.status === 200 ? q.data.data : undefined
  const list = (d?.spots ?? [])
    .filter((s) => (side === 'both' || s.side === side) && (!theirs || s.habit === 'theirs'))
    .sort((a, b) => Number(b.habit === 'theirs') - Number(a.habit === 'theirs') || share(b) - share(a))
  const rows = all ? list : list.slice(0, LIMIT)
  const habits = (d?.spots ?? []).filter((s) => s.habit === 'theirs').slice(0, 3)
  return (
    <>
      <PageHead>
        <MapSelect required fallback={map} />
      </PageHead>
      {q.data && q.data.status !== 200 && <p className="mt-10 text-muted-foreground">No repeated spots on this map in this window.</p>}
      {d && map && (
        <>
          {habits.length > 0 && (
            <Section title="Plan for">
              <ol className="border-t border-border">
                {habits.map((s) => (
                  <li key={`${s.cell}${s.ability}${s.side}`} className="border-b border-border py-2.5 text-muted-foreground">
                    <b className="mr-1.5 font-semibold text-foreground">
                      Expect {title(s.agent)}'s {abilityTitle(s.ability).toLowerCase()} on {s.side === 'attacker' ? 'attack' : 'defence'}.
                    </b>
                    Same place in <RateText rate={s.rounds} />, league <RateText rate={s.league} />.
                  </li>
                ))}
              </ol>
            </Section>
          )}
          <Section title="Repeated spots" sub="Places where they cast one ability within 3.5 m in 3 or more rounds; the caster's position">
            <div className="flex flex-wrap items-start gap-8">
              <Minimap map={map} size={460}>
                {rows.map((s, i) => {
                  const g = d.grid
                  const on = hover === i
                  return (
                    <g key={`${s.cell}${s.ability}${s.side}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(undefined)}>
                      <circle
                        cx={((s.cell % g) + 0.5) / g}
                        cy={(Math.floor(s.cell / g) + 0.5) / g}
                        r={on ? 0.026 : 0.021}
                        fill={s.side === 'attacker' ? 'var(--side-1)' : 'var(--side-2)'}
                        stroke={s.habit === 'theirs' ? 'var(--foreground)' : 'var(--background)'}
                        strokeWidth={s.habit === 'theirs' ? 0.006 : 0.003}
                      />
                      <text x={((s.cell % g) + 0.5) / g} y={(Math.floor(s.cell / g) + 0.5) / g + 0.009} fontSize={0.026} textAnchor="middle" fill="var(--primary-foreground)" fontWeight={600}>
                        {i + 1}
                      </text>
                    </g>
                  )
                })}
              </Minimap>
              <div className="min-w-[420px] flex-1">
                <div className="mb-4 flex flex-wrap items-center gap-1" role="group" aria-label="Filter">
                  {SIDES.map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={side === v}
                      onClick={() => setSide(v)}
                      className={cn('rounded-md border border-input px-3 py-1 text-label text-muted-foreground hover:text-foreground', side === v && 'border-primary bg-accent-tint text-foreground')}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={theirs}
                    onClick={() => setTheirs(!theirs)}
                    className={cn('ml-2 rounded-md border border-input px-3 py-1 text-label text-muted-foreground hover:text-foreground', theirs && 'border-primary bg-accent-tint text-foreground')}
                  >
                    Their habits only
                  </button>
                </div>
                {list.length === 0 ? (
                  <p className="text-muted-foreground">No spots for this filter.</p>
                ) : (
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b border-border text-left text-label text-muted-foreground">
                        <th className="w-7 py-1.5 font-medium">#</th>
                        <th className="py-1.5 font-medium">Ability</th>
                        <th className="py-1.5 text-right font-medium">Their rounds</th>
                        <th className="py-1.5 text-right font-medium">League</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((s, i) => (
                        <tr
                          key={`${s.cell}${s.ability}${s.side}`}
                          onMouseEnter={() => setHover(i)}
                          onMouseLeave={() => setHover(undefined)}
                          className={cn('h-9 border-b border-border', hover === i && 'bg-accent')}
                        >
                          <td className="xn">{i + 1}</td>
                          <td>
                            <span className="flex items-center gap-2">
                              <span className={cn('size-2 shrink-0 rounded-full', s.side === 'attacker' ? 'bg-side-1' : 'bg-side-2')} />
                              <AgentIcon name={title(s.agent)} size={20} />
                              <span className="truncate">{abilityTitle(s.ability)}</span>
                              {s.habit === 'theirs' && <span className="rounded-chip bg-accent-tint px-1.5 text-caption text-accent-text">Their habit</span>}
                              {s.early.x * 2 > s.early.n && <span className="text-caption text-faint">setup</span>}
                            </span>
                          </td>
                          <td className="text-right">
                            <RateText rate={s.rounds} compact />
                            <span className="xn"> {s.rounds.unit}</span>
                          </td>
                          <td className="text-right">
                            <RateText rate={s.league} compact />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {list.length > LIMIT && (
                  <button type="button" onClick={() => setAll(!all)} className="mt-3 text-label text-accent-text hover:underline">
                    {all ? 'Show fewer' : `Show all ${list.length}`}
                  </button>
                )}
                <p className="mt-3 text-label text-faint">
                  Setup: more than half of the casts before 20 s. Their habit: a setup in 4 or more maps, in 80% or more of them, well above the league. Red attack, teal defence.
                </p>
              </div>
            </div>
          </Section>
        </>
      )}
    </>
  )
}
