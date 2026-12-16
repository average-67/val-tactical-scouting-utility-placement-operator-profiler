import type { TeamEntry } from '@/api/generated'

export function TeamKpis({ team }: { team: Pick<TeamEntry, 'series' | 'wins' | 'played'> }) {
  const kpis = [
    ...(team.series.hidden || team.series.n === 0
      ? []
      : [{ label: 'Series won', x: team.series.x, n: team.series.n }]),
    { label: 'Maps won', x: team.wins, n: team.played },
  ]
  return (
    <dl className="head-sub flex rounded-md bg-raised py-3.5 [--hd:640ms]">
      {kpis.map((k) => (
        <div
          key={k.label}
          className="flex flex-col-reverse border-l border-border px-3 first:border-0 md:px-[22px]"
        >
          <dt className="mt-1.5 font-label text-[11px] font-medium text-faint">{k.label}</dt>
          <dd className="font-label text-[34px] leading-none font-bold tracking-[-0.02em]">
            {k.x}
            <span className="text-base font-medium text-faint">/{k.n}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}
