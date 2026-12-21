import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useCounters } from '@/api/generated'
import { Block, Note, Verdict } from '@/components/shared/layout'
import { icon, words } from '@/components/shared/counter-lines'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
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
            empty="No call held up well enough here to plan around. Try a wider window."
          />
          {rows.length > 3 && (
            <Block
              title="Every counter, strongest first"
              sub="Each line is a call that held up, with its own sample"
              className="mt-(--g)"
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
          <div className="reveal mt-(--g)">
            <Note>
              Each line is a call that held up when we checked it on games its rule never saw. How
              each one did is on the Accuracy page.
            </Note>
          </div>
        </>
      )}
    </>
  )
}
