import { createFileRoute } from '@tanstack/react-router'
import { useMatchup } from '@/api/generated'
import type { MatchupOut } from '@/api/generated'
import { MapImage } from '@/components/scout/map-image'
import { OpponentSelect, useTeamNames } from '@/components/scout/pickers'
import { RateText } from '@/components/scout/rate'
import { Section } from '@/components/scout/section'
import { PageHead, Status } from '@/components/scout/shell'
import { apart, LABEL } from '@/lib/habits'
import { abilityTitle } from '@/lib/layer'
import { mapTitle } from '@/lib/format'

export const Route = createFileRoute('/matchup')({ component: Matchup })

function Matchup() {
  const { team, window, opponent } = Route.useSearch()
  const q = useMatchup(team, { opponent: opponent ?? '', window }, { query: { enabled: !!opponent } as never })
  const m = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead>
        <OpponentSelect label="Our team" />
      </PageHead>
      {!opponent && <p className="mt-10 text-muted-foreground">Choose the team that plays against them, usually our own, to compare.</p>}
      {opponent && (
        <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? (q.data.data as { code: string }).code : undefined} />
      )}
      {m && <Body m={m} team={team} opponent={opponent!} />}
    </>
  )
}

function Body({ m, team, opponent }: { m: MatchupOut; team: string; opponent: string }) {
  const { name } = useTeamNames()
  const [them, us] = [name(team), name(opponent)]
  const quiet = m.counters.length - m.counters.filter((c) => c.near.length > 0).length
  const diffs = m.habits.filter((h) => apart(h.team, h.opponent) !== 0 && h.repeats)
  const maps = m.team.maps.map((t) => ({ map: t.map, t, o: m.opponent.maps.find((x) => x.map === t.map) }))
  return (
    <>
      <Section title="Where the teams differ" sub={`${them} against ${us}, all maps; only gaps that are clear and carry to later games`}>
        {diffs.length === 0 ? (
          <p className="text-muted-foreground">No clear difference in habits.</p>
        ) : (
          <ol className="border-t border-border">
            {diffs.map((h) => (
              <li key={`${h.key}${h.side}`} className="border-b border-border py-2.5 text-muted-foreground">
                <b className="mr-1.5 font-semibold text-foreground">
                  {LABEL[h.key]}
                  {h.side && ` on ${h.side === 'attacker' ? 'attack' : 'defence'}`}: {apart(h.team, h.opponent) > 0 ? them : us} more.
                </b>
                {them} <RateText rate={h.team} />, {us} <RateText rate={h.opponent} />.
              </li>
            ))}
          </ol>
        )}
      </Section>

      <Section title="Maps side by side" sub="Rounds won in the window">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Map</th>
              <th className="py-1.5 text-right font-medium">{them}</th>
              <th className="py-1.5 text-right font-medium">{us}</th>
            </tr>
          </thead>
          <tbody>
            {maps.map(({ map, t, o }) => (
              <tr key={map} className="h-9 border-b border-border hover:bg-accent">
                <td>
                  <span className="flex items-center gap-2.5">
                    <MapImage map={map} />
                    {mapTitle(map)}
                  </span>
                </td>
                <td className="text-right">
                  <RateText rate={t.rounds} />
                </td>
                <td className="text-right">{o ? <RateText rate={o.rounds} /> : <span className="text-faint">not played</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {m.team.operator?.main_holder && (
          <p className="mt-3 text-muted-foreground">
            Operator: {them} {m.team.operator.main_holder}
            {m.opponent.operator?.main_holder && `, ${us} ${m.opponent.operator.main_holder}`}.
          </p>
        )}
      </Section>

      <Section title={`Where ${us} already plays into ${them}`} sub={`${them}'s most used defence spots, and what ${us} casts within 8 m of each on attack`}>
        {m.counters.filter((c) => c.near.length > 0).length === 0 ? (
          <p className="text-muted-foreground">None of their most used defence spots has 8 or more of our attack casts near it.</p>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Map</th>
                <th className="py-1.5 font-medium">Their defence spot</th>
                <th className="py-1.5 font-medium">Our attack casts near it</th>
              </tr>
            </thead>
            <tbody>
              {m.counters
                .filter((c) => c.near.length > 0)
                .map((c) => (
                <tr key={`${c.map}${c.spot_cell}${c.ability}`} className="h-9 border-b border-border align-middle hover:bg-accent">
                  <td>
                    <span className="flex items-center gap-2.5">
                      <MapImage map={c.map} />
                      {mapTitle(c.map)}
                    </span>
                  </td>
                  <td>
                    {abilityTitle(c.ability)} · <RateText rate={c.hit} />
                  </td>
                  <td className="py-1.5 text-muted-foreground">
                    {c.near.map((n, i) => (
                          <span key={n.ability}>
                            {i > 0 && ', '}
                            {abilityTitle(n.ability)} {n.count.x}/{n.count.n} casts
                          </span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {quiet > 0 && <p className="mt-3 text-label text-faint">{quiet} more of their spots have no attack cast of ours near them (8 or more casts needed).</p>}
      </Section>
    </>
  )
}
