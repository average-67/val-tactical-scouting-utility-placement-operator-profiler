import { useMapsSiteRead, Side } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Block } from '@/components/shared/layout'
import { RateText } from '@/components/shared/rate'
import { errorOf, ok } from '@/lib/query/api'
import { evidenceWord } from '@/lib/stats/flags'
import { siteRows, strongest } from '@/lib/stats/site-read'
import { mapTitle } from '@/lib/text/format'
import { Skeleton } from '@/components/ui/skeleton'

const Pending = () => <Skeleton role="status" aria-label="Loading" className="mt-4 h-24" />

type SiteReadBlockProps = {
  team: string
  map: string
  window?: string
}

export function SiteReadBlock({ team, map, window }: SiteReadBlockProps) {
  const q = useMapsSiteRead(team, { map, window, side: Side.attacker })
  const d = ok(q.data)
  const err = errorOf(q.data)
  if (q.isPending) return <Pending />
  if (err) return <ErrorNotice code={err.code} params={err.params} />
  if (!d) return null
  const rows = siteRows(d)
  const best = strongest(rows)
  return (
    <div className="mt-4">
      <Block
        title="Where do their attackers stand, and where do they plant?"
        sub="Where at least 3 attackers were alive by each time, and which site they planted next, against the league. Only rounds with a plant after that time count."
      >
        {rows.length === 0 ? (
          <p className="text-muted-foreground">
            No planted round on {mapTitle(map)} in this window.
          </p>
        ) : (
          <>
            <p className="font-medium">
              {best
                ? `With attackers in ${best.row.area} by ${best.row.by_s} s, they plant ${best.hit.site} in ${best.hit.rate.x}/${best.hit.rate.n} rounds.`
                : 'No time stands clearly above the league, so counts are shown without a verdict.'}
            </p>
            <p className="mt-1 text-label text-muted-foreground">{evidenceWord(d.evidence)}</p>
            <ul className="mt-3 grid gap-4 md:grid-cols-2">
              {rows.map((r) => (
                <li key={r.by_s} className="min-w-0">
                  <p className="mb-1">
                    <span className="font-medium">
                      By {r.by_s} s: {r.area}
                    </span>{' '}
                    <RateText rate={r.rounds} />
                  </p>
                  <BarList
                    items={r.hits.map((h) => ({
                      key: h.hit.site,
                      label: h.hit.site,
                      rate: h.hit.rate,
                      ref: h.league ?? undefined,
                    }))}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </Block>
    </div>
  )
}
