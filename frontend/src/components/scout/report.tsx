import type { ReactNode } from 'react'
import { useTeams } from '@/api/generated'
import { windowLabel } from '@/lib/window'

/** Same file in both apps: the scouting brief's paper, cover, plan and topic pieces. Game parts live in the route. */

const TODAY = new Date().toISOString().slice(0, 10)

/** Names for the cover and the running header; falls back to the slugs while the lists load. */
/** `games`: the sample the answer used; without a `window` the API may have fallen back to a season, so the label follows the window that holds that many games. */
/** `f`: the window list of the scouted team (/filters in LoL, filter values in VALORANT). */
export type WindowList = { meta?: { value: string; games: number } | null; windows?: { value: string; games: number }[] }

export function useReportMeta(team: string, opponent: string | undefined, window: string | undefined, f: WindowList | undefined, games?: number) {
  const teams = useTeams()
  const list = teams.data?.status === 200 ? teams.data.data : []
  const name = (slug?: string) => list.find((t) => t.slug === slug)?.name ?? slug ?? ''
  const used = !window && games !== undefined && f?.meta?.games !== games ? f?.windows?.find((w) => w.games === games)?.value : undefined
  const win = window ?? used ?? f?.meta?.value ?? 'all'
  return { team: name(team), opponent: name(opponent), window: windowLabel(win), date: TODAY, fellBack: !!used }
}

export type Meta = ReturnType<typeof useReportMeta>

/** Screen-only controls: print or save as PDF (the main route), the server PDF as the second choice. */
export function ReportActions({ pdf }: { pdf: string }) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => globalThis.print()} className="rounded-md bg-primary px-3 py-1 text-label font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring">
        Print / Save as PDF
      </button>
      <a href={pdf} target="_blank" rel="noreferrer" className="rounded-md border border-input px-3 py-1 text-label text-foreground row-live focus-visible:outline-2 focus-visible:outline-ring">
        Download server PDF
      </a>
    </div>
  )
}

const NOTICE = 'Not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.'

/** Running header and footer of every printed page as @page margin boxes: the only place a repeating, dynamic text fits on paper. */
const pageBoxes = (meta: Meta, credit: string) => `@media print { @page {
  @top-left { content: ${JSON.stringify(`${meta.team} vs ${meta.opponent}`)}; }
  @top-right { content: ${JSON.stringify(`${meta.window} · generated ${meta.date}`)}; }
  @bottom-left { content: ${JSON.stringify(`${NOTICE} Match data: GRID, aggregated. ${credit}`)}; }
} }`

/** The sheet: light on screen and on paper; the running header and footer repeat on every printed page. */
export function Paper({ meta, credit, children }: { meta: Meta; credit: string; children: ReactNode }) {
  return (
    <article className="paper" aria-label="Scouting brief">
      <style>{pageBoxes(meta, credit)}</style>
      {children}
      <div className="rp-foot">
        <p>{NOTICE}</p>
        <p>Match data: GRID, aggregated. {credit} Every figure is a share with x/n, the games or rounds behind it.</p>
      </div>
    </article>
  )
}

export type Fact = { label: string; value: ReactNode }

/** Page 1: who, for whom, over what; the hero sits at the right, dimmed. */
export function Cover({ kicker, team, forTeam, facts, hero, children }: { kicker: string; team: string; forTeam: string; facts: Fact[]; hero?: ReactNode; children: ReactNode }) {
  return (
    <section className="rp-cover">
      <header className="rp-head">
        {hero && (
          <div className="rp-hero" aria-hidden>
            {hero}
          </div>
        )}
        <p className="rp-kicker">{kicker}</p>
        <h1 className="rp-title">{team}</h1>
        <p className="rp-for">
          Scouted for <strong>{forTeam}</strong>
        </p>
        <dl className="rp-facts">
          {facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
      </header>
      {children}
    </section>
  )
}

export type Tendency = { icon?: ReactNode; lead: string; rest: ReactNode }

/** The 3 to 5 habits, each a sentence with its sample. */
export function Tendencies({ items }: { items: Tendency[] }) {
  return (
    <div className="rp-block">
      <h2 className="rp-h2">Key tendencies</h2>
      {items.length === 0 ? (
        <p className="text-muted-foreground">No habit stands out in this window: the picks and bans are spread out.</p>
      ) : (
        <ol className="rp-tend">
          {items.slice(0, 5).map((t, i) => (
            <li key={t.lead}>
              <span className="rp-num">{i + 1}</span>
              <span className="rp-ico">{t.icon}</span>
              <span>
                <strong>{t.lead}</strong> <span className="text-muted-foreground">{t.rest}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

/** The plan: columns of short answers to what to do about it. */
export function Plan({ cols }: { cols: { title: string; sub: string; children: ReactNode }[] }) {
  return (
    <div className="rp-block">
      <h2 className="rp-h2">The plan</h2>
      <div className="rp-plan" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
        {cols.map((c) => (
          <div key={c.title}>
            <h3>{c.title}</h3>
            <p>{c.sub}</p>
            {c.children}
          </div>
        ))}
      </div>
    </div>
  )
}

/** One topic after the cover; `page` starts it on a new printed page. */
export function Topic({ title, sub, page, children }: { title: string; sub?: string; page?: boolean; children: ReactNode }) {
  return (
    <section className={page ? 'rp-topic rp-page' : 'rp-topic'}>
      <h2 className="rp-h2 rp-h2-lg">{title}</h2>
      {sub && <p className="rp-sub">{sub}</p>}
      <div className="rp-body">{children}</div>
    </section>
  )
}
