import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useMapsUtility } from '@/api/generated'
import { CellDots, Minimap } from '@/components/scout/minimap'
import { MapSelect, useMapOrDefault } from '@/components/scout/pickers'
import { Section } from '@/components/scout/section'
import { PageHead } from '@/components/scout/shell'
import { abilityTitle, cells } from '@/lib/layer'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/maps/utility')({ component: Utility })

const SIDES = [
  ['both', 'Both sides'],
  ['attacker', 'Attack'],
  ['defender', 'Defence'],
] as const

function Utility() {
  const { team, window, map: mapParam } = Route.useSearch()
  const map = useMapOrDefault(team, window, mapParam)
  const q = useMapsUtility(team, { map: map ?? '', window }, { query: { enabled: !!map } as never })
  const [side, setSide] = useState<'both' | 'attacker' | 'defender'>('both')
  const [ability, setAbility] = useState<string>()
  const layer = q.data?.status === 200 ? q.data.data : undefined
  const all = layer ? cells(layer) : []
  const bySide = all.filter((c) => side === 'both' || c.side === side)
  const totals = Object.entries(
    bySide.reduce<Record<string, number>>((t, c) => ({ ...t, [c.ability ?? '']: (t[c.ability ?? ''] ?? 0) + c.count }), {}),
  ).sort((a, b) => b[1] - a[1])
  const shown = bySide.filter((c) => !ability || c.ability === ability)
  return (
    <>
      <PageHead>
        <MapSelect required fallback={map} />
      </PageHead>
      <Section title="Where their utility goes" sub="Where the caster stood, not where the ability landed; cells with 8 or more casts, dot size is the casts there">
        {q.data && q.data.status !== 200 && <p className="text-muted-foreground">No utility casts on this map in this window.</p>}
        {layer && map && (
          <div className="flex flex-wrap items-start gap-8">
            <Minimap map={map}>
              <CellDots cells={shown} />
            </Minimap>
            <div className="min-w-[300px] flex-1">
              <div className="mb-4 flex gap-1" role="group" aria-label="Side">
                {SIDES.map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={side === v}
                    onClick={() => setSide(v)}
                    className={cn(
                      'rounded-md border border-input px-3 py-1 text-label text-muted-foreground hover:text-foreground',
                      side === v && 'border-primary bg-accent-tint text-foreground',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border text-left text-label text-muted-foreground">
                    <th className="py-1.5 font-medium">Ability</th>
                    <th className="py-1.5 text-right font-medium">Casts in the marked cells</th>
                  </tr>
                </thead>
                <tbody>
                  {totals.map(([a, n]) => (
                    <tr
                      key={a}
                      onClick={() => setAbility(ability === a ? undefined : a)}
                      className={cn('h-9 cursor-pointer border-b border-border hover:bg-accent', ability === a && 'bg-accent-tint')}
                    >
                      <td>{abilityTitle(a)}</td>
                      <td className="text-right">
                        <span className="xn">{n} casts</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-label text-faint">Click an ability to show only its casts. Red attack, teal defence.</p>
            </div>
          </div>
        )}
      </Section>
    </>
  )
}
