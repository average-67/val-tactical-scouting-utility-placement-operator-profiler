import { useProtect } from '@/api/generated'
import { Block, Note } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { RateText } from '@/components/shared/rate'
import { ok } from '@/lib/query/api'
import { EVIDENCE, PROTECT_WORD, protectLead, protectVerdict, WHY_WORD } from '@/lib/stats/veto'
import { mapTitle } from '@/lib/text/format'
import { FailedNote } from './failed-note'

const SUB =
  'How often opponents spent their first ban on your best map and your most played map, against the league. Few events recorded vetoes, so counts are small.'

export function Protect({ team, window }: { team?: string; window?: string }) {
  const res = useProtect(team ?? '', { window }, { query: { enabled: !!team } })
  const data = ok(res.data)
  const rows = (data?.suggestions ?? []).flatMap((s) =>
    s.subject ? [{ s, map: s.subject, verdict: protectVerdict(s) }] : [],
  )
  return (
    <Block fresh title="Which of your maps will they ban first?" sub={SUB}>
      {!team && <Note>Pick your team to see which of its maps opponents ban first.</Note>}
      {team && res.isPending && (
        <div
          role="status"
          className="h-24 animate-pulse rounded-lg bg-track"
          aria-label="Loading"
        />
      )}
      {team && res.data && !data && <FailedNote res={res.data} />}
      {data && rows.length === 0 && (
        <Note>No map has enough games to say which one gets banned first.</Note>
      )}
      {rows.length > 0 && (
        <>
          <p className="font-medium">{protectLead(rows, mapTitle)}</p>
          <ul data-testid="protect-rows" className="mt-3 space-y-3">
            {rows.map(({ s, map, verdict }) => (
              <li key={s.why ?? map} className="flex items-start gap-3">
                <MapImage map={map} width={64} height={28} />
                <div className="min-w-0">
                  <p>
                    {WHY_WORD[s.why ?? ''] ?? 'Your map'}: {mapTitle(map)}
                  </p>
                  <p className="text-label text-muted-foreground">
                    First ban in <RateText rate={s.rate} />
                    {s.league && (
                      <>
                        , league <RateText rate={s.league} />
                      </>
                    )}
                  </p>
                  <p className="text-label text-foreground">{PROTECT_WORD[verdict]}</p>
                  <p className="text-caption text-faint">{EVIDENCE[s.evidence]}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Block>
  )
}
