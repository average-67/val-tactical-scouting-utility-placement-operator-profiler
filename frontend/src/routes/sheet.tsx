import { createFileRoute } from '@tanstack/react-router'
import { useSheet } from '@/api/generated'
import type { SheetMap } from '@/api/generated'
import { AgentIcon } from '@/components/scout/agent-icon'
import { AbilityIcon, BarList, KpiStrip, SideDot, sumRate, Verdict } from '@/components/scout/dash'
import type { Line } from '@/components/scout/dash'
import { MapImage } from '@/components/scout/map-image'
import { OpponentSelect } from '@/components/scout/pickers'
import { RateText } from '@/components/scout/rate'
import { PageHead, Status } from '@/components/scout/shell'
import { Kpi } from '@/components/scout/viz'
import { mapTitle } from '@/lib/format'
import { abilityTitle } from '@/lib/layer'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/sheet')({ component: Brief })

const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())
const btn = 'rounded-md px-3 py-1 text-label font-medium hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring'

function Brief() {
  const { team, window, opponent } = Route.useSearch()
  const q = useSheet(team, { opponent: opponent ?? '', window }, { query: { enabled: !!opponent } as never })
  const s = q.data?.status === 200 ? q.data.data : undefined
  const pdf = `/api/teams/${team}/sheet.pdf?opponent=${opponent ?? ''}${window ? `&window=${window}` : ''}`
  return (
    <>
      <PageHead>
        <OpponentSelect label="Our team" />
        {opponent && (
          <>
            <a href={pdf} className={`${btn} bg-primary text-primary-foreground`}>
              Download PDF
            </a>
            <button type="button" onClick={() => window_print()} className={`${btn} border border-input text-foreground`}>
              Print
            </button>
          </>
        )}
      </PageHead>
      {!opponent && <p className="mt-10 text-muted-foreground">Choose our team to build the one-page brief for each map of the series.</p>}
      {opponent && <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? (q.data.data as { code: string }).code : undefined} />}
      {s && s.maps.length === 0 && <p className="mt-10 text-muted-foreground">No map in the predicted pool.</p>}
      {s && s.maps.length > 0 && <Body maps={s.maps} />}
    </>
  )
}

const window_print = () => globalThis.print()

function Body({ maps }: { maps: SheetMap[] }) {
  const likelyBan = [...maps].filter((m) => m.veto && solid(m.veto.bans) && m.veto.bans.x >= 2).sort((a, b) => b.veto!.bans.x - a.veto!.bans.x)[0]
  const bestPlant = [...maps].filter((m) => solid(m.post_plant)).sort((a, b) => percent(b.post_plant) - percent(a.post_plant))[0]
  const lines: Line[] = [
    {
      lead: `${maps.length} ${maps.length === 1 ? 'map' : 'maps'} in the predicted pool.`,
      rest: (
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {maps.map((m) => (
            <span key={m.map} className="flex items-center gap-1.5">
              <MapImage map={m.map} width={36} height={16} />
              {mapTitle(m.map)}
            </span>
          ))}
        </span>
      ),
    },
  ]
  if (likelyBan) lines.push({ lead: `They are likeliest to ban ${mapTitle(likelyBan.map)}.`, rest: <>Banned in <RateText rate={likelyBan.veto!.bans} />.</> })
  if (bestPlant) lines.push({ lead: `Best post-plant record on ${mapTitle(bestPlant.map)}.`, rest: <>Rounds won after the plant: <RateText rate={bestPlant.post_plant} />.</> })
  return (
    <>
      <Verdict question="What is the plan for each map of the series?" lines={lines} empty="" image={bestPlant ?? likelyBan ? <MapImage map={(bestPlant ?? likelyBan)!.map} width={400} height={88} className="h-full w-full rounded-none bg-transparent" /> : undefined} />
      <KpiStrip>
        <Kpi label="Pistol rounds won, all maps" rate={sumRate(maps.map((m) => m.pistol), 'rounds')} />
        <Kpi label="Post-plant rounds won, all maps" rate={sumRate(maps.map((m) => m.post_plant), 'rounds')} />
        <Kpi label="Rounds with an Operator held" rate={sumRate(maps.flatMap((m) => (m.operator?.hold ? [m.operator.hold] : [])), 'rounds')} />
      </KpiStrip>
      <div className="mt-6 space-y-6">
        {maps.map((m) => (
          <MapBrief key={m.map} m={m} />
        ))}
      </div>
    </>
  )
}

function MapBrief({ m }: { m: SheetMap }) {
  const chip = (f: 'pistol' | 'post_plant' | 'comp') => (m.chips.find((c) => c.field === f)?.repeats ? 'carries to later games' : 'history only')
  const hits = m.counters.filter((c) => c.near.length > 0)
  return (
    <section className="brief-map rounded-lg border border-border bg-card p-5">
      <h2 className="flex items-center gap-3 text-section font-semibold">
        <MapImage map={m.map} width={84} height={36} />
        {mapTitle(m.map)}
      </h2>
      <div className="mt-4 grid items-start gap-6 xl:grid-cols-2 print:grid-cols-2">
        <div>
          <BarList
            refName="none"
            items={[
              ...(m.veto
                ? [
                    { key: 'b', label: 'Banned', rate: m.veto.bans },
                    { key: 'f', label: 'First ban', rate: m.veto.first_bans },
                    { key: 'p', label: 'Picked', rate: m.veto.picks },
                  ]
                : []),
              { key: 'pi', label: 'Pistol rounds won', rate: m.pistol, hint: `${chip('pistol')} · ` },
              { key: 'pp', label: 'Won after the plant', rate: m.post_plant, hint: `${chip('post_plant')} · ` },
              ...(m.operator?.hold ? [{ key: 'op', label: m.operator.main_holder ? `Operator, ${m.operator.main_holder}` : 'Operator', rate: m.operator.hold }] : []),
            ]}
          />
          <div className="mt-4 flex items-center gap-2 border-t border-border pt-3">
            <span className="text-muted-foreground">Top comp</span>
            {m.comp.length === 0 ? '—' : m.comp.map((a) => <AgentIcon key={a} name={title(a)} size={32} />)}
            <span className="text-caption text-faint">{chip('comp')}</span>
          </div>
        </div>
        <div>
          <h3 className="text-label font-medium text-muted-foreground">Setups before 20 s</h3>
          <ul className="mt-1.5 border-t border-border">
            {m.defaults.map((s) => (
              <li key={`${s.cell}${s.ability}${s.side}`} className="flex h-9 items-center gap-2.5 border-b border-border">
                <SideDot side={s.side} />
                <AgentIcon name={title(s.agent)} size={20} />
                <AbilityIcon ability={s.ability} size={20} />
                <span className="flex-1">{abilityTitle(s.ability)}</span>
                <RateText rate={s.rounds} />
              </li>
            ))}
            {m.defaults.length === 0 && <li className="h-9 border-b border-border py-2 text-muted-foreground">No repeated setup.</li>}
          </ul>
          <h3 className="mt-5 text-label font-medium text-muted-foreground">Our attack near their defence spots</h3>
          <ul className="mt-1.5 border-t border-border">
            {hits.map((c) => (
              <li key={`${c.spot_cell}${c.ability}`} className="flex flex-wrap items-center gap-x-2 border-b border-border py-2">
                <AbilityIcon ability={c.ability} size={20} />
                {abilityTitle(c.ability)} · <RateText rate={c.hit} />
                <span className="text-muted-foreground">near: {c.near.map((n) => `${abilityTitle(n.ability)} ${n.count.x}/${n.count.n} casts`).join(', ')}</span>
              </li>
            ))}
            {hits.length === 0 && <li className="h-9 border-b border-border py-2 text-muted-foreground">No cast of ours near their usual spots.</li>}
          </ul>
        </div>
      </div>
    </section>
  )
}
