import { createFileRoute } from '@tanstack/react-router'
import { useCounters } from '@/api/generated'
import type { Suggestion } from '@/api/generated'
import { AgentIcon } from '@/components/scout/agent-icon'
import { AbilityIcon, Block, Note, Verdict } from '@/components/scout/dash'
import type { Line } from '@/components/scout/dash'
import { MapImage } from '@/components/scout/map-image'
import { RateText } from '@/components/scout/rate'
import { PageHead, Status } from '@/components/scout/shell'
import { mapTitle } from '@/lib/format'
import { abilityTitle } from '@/lib/layer'

export const Route = createFileRoute('/counters')({ component: Counters })

const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())
const SIDE = { attacker: 'attack', defender: 'defence' } as const
const where = (s: Suggestion) => [s.map && `on ${mapTitle(s.map)}`, s.side && `on ${SIDE[s.side]}`].filter(Boolean).join(' ')

/** Each rule as the habit seen and the plan against it. Shares are first choices, not tested against results, and the page says so. */
function words(s: Suggestion): Line {
  const at = where(s)
  switch (s.rule) {
    case 'operator_hold':
      return { lead: `Expect an Operator ${at}.`, rest: <>They hold one in <RateText rate={s.evidence} />. Plan entries that avoid its long angle, or flash and smoke it first.</> }
    case 'operator_agent':
      return { lead: `Their Operator is on ${title(s.subject ?? '')}.`, rest: <>That agent holds it in <RateText rate={s.evidence} /> of their Operator rounds. Track that player's position before you commit.</> }
    case 'spot':
      return { lead: `${abilityTitle(s.subject ?? '')} goes to the same spot ${at}.`, rest: <>In <RateText rate={s.evidence} />, well above the league. Pre-plan the clear, or hit where it is not.</> }
    case 'first_ban':
      return { lead: `They ban ${mapTitle(s.subject ?? '')} first.`, rest: <>In <RateText rate={s.evidence} />. Do not count on playing it.</> }
    case 'eco_threat':
      return { lead: 'Their eco rounds are dangerous.', rest: <>They win <RateText rate={s.evidence} />. Hold angles and trade on their eco rather than peeking alone.</> }
  }
}

function icon(s: Suggestion) {
  if (s.rule === 'operator_agent' && s.subject) return <AgentIcon name={title(s.subject)} size={20} />
  if (s.rule === 'spot' && s.subject) return <AbilityIcon ability={s.subject} size={20} />
  if (s.map) return <MapImage map={s.map} width={44} height={20} />
  return null
}

function Counters() {
  const { team, window } = Route.useSearch()
  const q = useCounters(team, { window })
  const out = q.data?.status === 200 ? q.data.data : undefined
  const rows = out?.suggestions ?? []
  return (
    <>
      <PageHead />
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
      {out && (
        <>
          <Verdict question="What should we prepare against them?" lines={rows.slice(0, 3).map(words)} empty="No habit is strong enough here to plan around. Try a wider window." />
          {rows.length > 3 && (
            <Block title="Every counter, strongest first" sub="Each line is a habit that cleared its rule, with its own sample" className="mt-4">
              <ul className="divide-y divide-border">
                {rows.map((s, i) => {
                  const w = words(s)
                  return (
                    <li key={i} className="flex items-start gap-3 py-2.5">
                      <span className="mt-0.5 flex w-11 shrink-0 justify-center">{icon(s)}</span>
                      <span>
                        <span className="font-semibold">{w.lead}</span> <span className="text-muted-foreground">{w.rest}</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </Block>
          )}
          <div className="mt-4">
            <Note>Each rule fires only on a habit that clears the privacy floor and a stated share (for example, the same spot in 60% of an agent's rounds and 10 points above the league). The shares are first choices, not tested against match results.</Note>
          </div>
        </>
      )}
    </>
  )
}
