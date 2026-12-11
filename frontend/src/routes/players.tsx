import { createFileRoute } from '@tanstack/react-router'
import { usePlayers } from '@/api/generated'
import type { Player, PlayersOut } from '@/api/generated'
import { AgentIcon } from '@/components/scout/agent-icon'
import { RateBar, RateText } from '@/components/scout/rate'
import { Section } from '@/components/scout/section'
import { PageHead, Status } from '@/components/scout/shell'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/players')({ component: Players })

const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())

function Players() {
  const { team, window } = Route.useSearch()
  const q = usePlayers(team, { window })
  const p = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead games={p?.players[0]?.maps.n} />
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
      {p && <Body p={p} />}
    </>
  )
}

function Body({ p }: { p: PlayersOut }) {
  const leans = p.players.flatMap((pl) => {
    const top = pl.agents[0]
    return top && solid(top.maps) && percent(top.maps) >= 50 ? [{ pl, top }] : []
  })
  return (
    <>
      {leans.length > 0 && (
        <Section title="Plan for">
          <ol className="border-t border-border">
            {leans.map(({ pl, top }) => (
              <li key={pl.name} className="border-b border-border py-2.5 text-muted-foreground">
                <b className="mr-1.5 font-semibold text-foreground">
                  {pl.name} mostly plays {title(top.agent)}.
                </b>
                <RateText rate={top.maps} /> of their maps.
              </li>
            ))}
          </ol>
        </Section>
      )}
      <Section title="Players and agent pools" sub="Share of the player's maps on each agent in this window">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Player</th>
              <th className="py-1.5 text-right font-medium">Played for the team</th>
              <th className="py-1.5 pl-8 font-medium">Agents</th>
            </tr>
          </thead>
          <tbody>
            {p.players.map((pl) => (
              <Row key={pl.name} pl={pl} />
            ))}
          </tbody>
        </table>
      </Section>
    </>
  )
}

function Row({ pl }: { pl: Player }) {
  return (
    <tr className="border-b border-border align-top hover:bg-accent">
      <td className="h-9 py-2 font-medium">{pl.name}</td>
      <td className="py-2 text-right">
        <RateText rate={pl.maps} />
      </td>
      <td className="py-2 pl-8">
        <ul className="grid gap-1.5">
          {pl.agents.slice(0, 6).map((a) => (
            <li key={a.agent} className="flex items-center gap-2.5">
              <AgentIcon name={title(a.agent)} size={20} />
              <span className="w-20">{title(a.agent)}</span>
              <RateBar rate={a.maps} />
              <RateText rate={a.maps} />
            </li>
          ))}
        </ul>
      </td>
    </tr>
  )
}
