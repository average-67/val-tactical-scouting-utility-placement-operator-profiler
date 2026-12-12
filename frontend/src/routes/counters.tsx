import { createFileRoute } from '@tanstack/react-router'
import { useCounters } from '@/api/generated'
import { Block, Note, Verdict } from '@/components/scout/dash'
import { icon, words } from '@/components/scout/counter-lines'
import { PageHead, Status } from '@/components/scout/shell'

export const Route = createFileRoute('/counters')({ component: Counters })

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
