import { createFileRoute } from '@tanstack/react-router'
import { useSheet } from '@/api/generated'
import type { SheetMap } from '@/api/generated'
import { AgentIcon } from '@/components/scout/agent-icon'
import { MapImage } from '@/components/scout/map-image'
import { OpponentSelect } from '@/components/scout/pickers'
import { RateText } from '@/components/scout/rate'
import { PageHead, Status } from '@/components/scout/shell'
import { mapTitle } from '@/lib/format'
import { abilityTitle } from '@/lib/layer'

export const Route = createFileRoute('/sheet')({ component: Brief })

const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())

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
          <a href={pdf} className="rounded-md bg-primary px-3 py-1 text-label font-medium text-primary-foreground hover:opacity-90">
            Download PDF
          </a>
        )}
      </PageHead>
      {!opponent && <p className="mt-10 text-muted-foreground">Choose our team to build the one-page brief for each map of the series.</p>}
      {opponent && <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? (q.data.data as { code: string }).code : undefined} />}
      {s?.maps.map((m) => <MapBrief key={m.map} m={m} />)}
      {s && s.maps.length === 0 && <p className="mt-10 text-muted-foreground">No map in the predicted pool.</p>}
    </>
  )
}

function MapBrief({ m }: { m: SheetMap }) {
  const chip = (f: 'pistol' | 'post_plant' | 'comp') => (m.chips.find((c) => c.field === f)?.repeats ? 'carries to later games' : 'history only')
  return (
    <section className="mt-12">
      <h2 className="flex items-center gap-3 text-section font-semibold">
        <MapImage map={m.map} width={84} height={36} />
        {mapTitle(m.map)}
      </h2>
      <div className="mt-3 grid grid-cols-[minmax(0,400px)_1fr] gap-x-12 gap-y-6">
        <dl className="border-t border-border">
          {(
            [
              ['Banned', m.veto ? <RateText key="b" rate={m.veto.bans} compact /> : '—'],
              ['First ban', m.veto ? <RateText key="f" rate={m.veto.first_bans} compact /> : '—'],
              ['Picked', m.veto ? <RateText key="p" rate={m.veto.picks} compact /> : '—'],
              ['Pistol rounds won', <span key="pi"><RateText rate={m.pistol} /> <span className="whitespace-nowrap text-caption text-faint">{chip('pistol')}</span></span>],
              ['Won after the plant', <span key="pp"><RateText rate={m.post_plant} /> <span className="whitespace-nowrap text-caption text-faint">{chip('post_plant')}</span></span>],
              ['Operator', <span key="op">{m.operator?.hold ? <RateText rate={m.operator.hold} /> : '—'} {m.operator?.main_holder && <span className="text-muted-foreground">{m.operator.main_holder}</span>}</span>],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="grid grid-cols-[140px_1fr] border-b border-border">
              <dt className="flex h-9 items-center text-muted-foreground">{k}</dt>
              <dd className="flex h-9 items-center">{v}</dd>
            </div>
          ))}
          <div className="grid grid-cols-[140px_1fr] border-b border-border">
            <dt className="flex h-9 items-center text-muted-foreground">Top comp</dt>
            <dd className="flex h-9 items-center gap-1">
              {m.comp.length === 0 ? '—' : m.comp.map((a) => <AgentIcon key={a} name={title(a)} size={24} />)}
            </dd>
          </div>
        </dl>
        <div>
          <h3 className="text-label font-medium text-muted-foreground">Setups before 20 s</h3>
          <ul className="mt-1.5 border-t border-border">
            {m.defaults.map((s) => (
              <li key={`${s.cell}${s.ability}${s.side}`} className="flex h-9 items-center gap-2.5 border-b border-border">
                <span className={`size-2 rounded-full ${s.side === 'attacker' ? 'bg-side-1' : 'bg-side-2'}`} />
                <AgentIcon name={title(s.agent)} size={20} />
                <span className="flex-1">{abilityTitle(s.ability)}</span>
                <RateText rate={s.rounds} />
              </li>
            ))}
            {m.defaults.length === 0 && <li className="h-9 border-b border-border py-2 text-muted-foreground">No repeated setup.</li>}
          </ul>
          <h3 className="mt-5 text-label font-medium text-muted-foreground">Our attack near their defence spots</h3>
          <ul className="mt-1.5 border-t border-border">
            {m.counters.filter((c) => c.near.length > 0).map((c) => (
              <li key={`${c.spot_cell}${c.ability}`} className="border-b border-border py-2">
                {abilityTitle(c.ability)} · <RateText rate={c.hit} />
                <span className="text-muted-foreground">
                  {' '}
                  near: {c.near.map((n) => `${abilityTitle(n.ability)} ${n.count.x}/${n.count.n} casts`).join(', ')}
                </span>
              </li>
            ))}
            {m.counters.every((c) => c.near.length === 0) && <li className="h-9 border-b border-border py-2 text-muted-foreground">No cast of ours near their usual spots.</li>}
          </ul>
        </div>
      </div>
    </section>
  )
}
