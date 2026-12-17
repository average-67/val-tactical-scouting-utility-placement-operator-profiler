import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useCounters } from '@/api/generated'
import { Block, Note, Verdict } from '@/components/shared/layout'
import { icon, words } from '@/components/shared/counter-lines'
import { PageHead, scopeOf, Status } from '@/components/page-head/page-head'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/counters')({
  validateSearch: pageSearch('window'),
  component: Counters,
})

function Counters() {
  const { team } = Route.useParams()
  const { window } = Route.useSearch()
  const q = useCounters(team, { window })
  const out = ok(q.data)
  const rows = out?.flags ?? []
  return (
    <>
      <PageHead scope={scopeOf(q.data)} filters={[]} />
      <Status pending={q.isPending} res={q.data} />
      {out && (
        <>
          <Verdict
            lines={rows.slice(0, 3).map(words)}
            empty="No habit is strong enough here to plan around. Try a wider window."
          />
          {rows.length > 3 && (
            <Block
              title="Every counter, strongest first"
              sub="Each line is a habit that passed its check, with its own sample"
              className="mt-4"
            >
              <ul className="divide-y divide-border">
                {rows.map((s, i) => {
                  const w = words(s)
                  return (
                    <li key={i} className="flex items-start gap-3 py-2.5">
                      <span className="mt-0.5 flex w-11 shrink-0 justify-center">{icon(s)}</span>
                      <span>
                        <span className="font-semibold">{w.lead}</span>{' '}
                        <span className="text-muted-foreground">{w.rest}</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </Block>
          )}
          <div className="reveal mt-4">
            <Note>
              A line shows only when a habit has 8 or more rounds (4 or more series for a first ban)
              and passes a set share, such as the same spot in 60% of an agent's rounds and 10
              points above the league. We chose these shares ourselves and have not tested them
              against match results.
            </Note>
          </div>
        </>
      )}
    </>
  )
}
