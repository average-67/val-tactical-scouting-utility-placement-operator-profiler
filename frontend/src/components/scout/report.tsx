import type { CSSProperties, ReactNode } from 'react'
import type { Rate } from '@/api/generated'
import { useTeams } from '@/api/generated'
import { useSheetTheme } from '@/lib/report-store'
import { cn } from '@/lib/utils'
import { windowLabel } from '@/lib/window'
import { RateText } from './rate'
import { Ed, EditToggle, Kept, KeptTile, TileList } from './report-editor'
import { TeamTag } from './team-tag'

/** Same file in both apps: the match report's paper, cover, plan and topic pieces. Game parts live in the route. */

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

/** Screen-only controls: print or save as PDF from the browser; the page printed is the page on screen. */
export function ReportActions({ ready = true }: { ready?: boolean }) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <button type="button" disabled={!ready} onClick={() => globalThis.print()} className="rounded-md disabled:opacity-50 bg-primary px-3 py-1 text-label font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring">
        Print / Save as PDF
      </button>
      <SheetThemePicker />
      <EditToggle />
    </div>
  )
}

/** Light or dark paper, on screen and in print; dark prints its background too. */
function SheetThemePicker() {
  const theme = useSheetTheme((s) => s.theme)
  const set = useSheetTheme((s) => s.set)
  return (
    <div role="group" aria-label="Sheet colours" className="inline-flex rounded-md border border-input p-0.5">
      {(['light', 'dark'] as const).map((t) => (
        <button key={t} type="button" aria-pressed={theme === t} onClick={() => set(t)} className={cn('rounded-[4px] px-2.5 py-0.5 text-label focus-visible:outline-2 focus-visible:outline-ring', theme === t ? 'bg-secondary font-medium text-foreground' : 'text-muted-foreground hover:text-foreground')}>
          {t === 'light' ? 'Light sheet' : 'Dark sheet'}
        </button>
      ))}
    </div>
  )
}

/** Riot's required notice, word for word, with the app's name; and the data licence sentence, on screen and on paper. */
export const riotNotice = (app: string) =>
  `${app} isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.`
export const LICENCE = 'Match data by GRID (© GRID eSports GmbH, Riot Games; © 2026 Cloud9 Esports), licensed for this hackathon only; aggregated results only.'

/** Running header and footer of every printed page as @page margin boxes: the only place a repeating, dynamic text fits on paper. */
/** The page colour of a dark sheet: each game's ink, the same as .paper[data-sheet="dark"] in report-editor.css. */
const DARK_PAGE: Record<string, string> = { lol: '#0a1428', val: '#0f1923' }

/** Margin boxes take one rule each: a comma list of margin boxes is not valid CSS and is dropped. */
const boxStyle = (box: string, dark: boolean) =>
  `color: ${dark ? '#a7b0bc' : '#586372'}; border-${box.startsWith('top') ? 'bottom' : 'top'}: 1px solid ${dark ? '#3c4a60' : '#d8dee5'};` +
  (box.startsWith('top') ? ' font: 500 7.5pt "Inter Variable", sans-serif; vertical-align: bottom; padding-bottom: 3mm;' : '')

/** On a dark sheet the whole page, margins included, takes the ink and the margin text turns light. */
const pageBoxes = (meta: Meta, credit: string, app: string, dark: boolean) => `@media print { @page {
${dark ? `  background: ${DARK_PAGE[document.documentElement.dataset.game ?? ''] ?? '#0e1624'};` : '  background-color: #fff;'}
  @top-left { content: ${JSON.stringify(`${meta.team} vs ${meta.opponent}`)}; }
  @top-right { content: ${JSON.stringify(`${meta.window} · generated ${meta.date}`)}; }
  @bottom-left { content: ${JSON.stringify(`${riotNotice(app)} ${credit} ${LICENCE}`)}; }
${['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((box) => `  @${box} { ${boxStyle(box, dark)} }`).join('\n')}
}${dark ? ' html, body { background: transparent !important; }' : ''} }`

/** The sheet, light or dark as the coach picked, the same on screen and on paper; the running header and footer repeat on every printed page. */
export function Paper({ meta, credit, app, children }: { meta: Meta; credit: string; app: string; children: ReactNode }) {
  const theme = useSheetTheme((s) => s.theme)
  return (
    <article className="paper" data-sheet={theme} aria-label="Match report">
      <style>{pageBoxes(meta, credit, app, theme === 'dark')}</style>
      {children}
      <div className="rp-foot">
        <p>{riotNotice(app)}</p>
        <p>{credit} {LICENCE} Every figure is a share with x/n, the games or rounds behind it.</p>
      </div>
    </article>
  )
}

export type Fact = { label: string; value: ReactNode }

/** Page 1: who against whom, over what window; the hero sits at the right, dimmed. */
export function Cover({ kicker, team, forTeam, tag, forTag, facts, hero, children }: { kicker: string; team: string; forTeam: string; tag?: string; forTag?: string; facts: Fact[]; hero?: ReactNode; children: ReactNode }) {
  return (
    <section className="rp-cover">
      <header className="rp-head">
        {hero && (
          <div className="rp-hero" aria-hidden>
            {hero}
          </div>
        )}
        <Ed k="kicker" text={kicker} as="p" className="rp-kicker" />
        <div className="rp-who">
          <div>
            {tag && <TeamTag tag={tag} current />}
            <Ed k="title" text={team} as="h1" className="rp-title" />
          </div>
          <div>
            <span className="rp-vs">vs</span>
            {forTag ? <TeamTag tag={forTag} name={forTeam} className="rp-foe" /> : <strong className="rp-foe">{forTeam}</strong>}
          </div>
        </div>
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

/** One glance: a large icon, a short label, the name and one value with its x/n. `drag`: the champion, agent or map a coach may copy onto the planning board. */
export function Tile({ k, icon, label, name, sub, rate, drag }: { k: string; icon: ReactNode; label?: string; name: string; sub?: ReactNode; rate?: Rate; drag?: { name: string; kind?: 'entity' | 'map' } }) {
  return (
    <KeptTile k={k} label={name} drag={drag} rate={rate} className="rp-tile">
      {label && <span className="rp-lab">{label}</span>}
      <span className="rp-ico">{icon}</span>
      <strong className="rp-name">{name}</strong>
      {sub && <span className="rp-note">{sub}</span>}
      {rate && (
        <span className="rp-val">
          <RateText rate={rate} />
        </span>
      )}
    </KeptTile>
  )
}

/** A grid of tiles, at most `cols` across; routes put `Tile`s inside. */
export function Tiles({ cols = 5, children }: { cols?: number; children: ReactNode }) {
  return (
    <ul className="rp-grid" style={{ '--cols': cols } as CSSProperties}>
      <TileList>{children}</TileList>
    </ul>
  )
}

/** The 3 to 5 calls of the report, each a tile. */
export type Tendency = { icon: ReactNode; label: string; name: string; sub?: ReactNode; rate: Rate; drag?: { name: string; kind?: 'entity' | 'map' } }

export function Tendencies({ items }: { items: Tendency[] }) {
  const shown = items.slice(0, 5)
  return (
    <div className="rp-block">
      <Ed k="title" text="Main calls" as="h2" className="rp-h2" />
      {items.length === 0 ? (
        <Ed k="none" text="No habit stands out in this window." as="p" className="mt-3 text-muted-foreground" />
      ) : (
        <Tiles>
          {shown.map((t) => (
            <Tile key={t.label + t.name} k={t.label + t.name} icon={t.icon} label={t.label} name={t.name} sub={t.sub} rate={t.rate} drag={t.drag} />
          ))}
        </Tiles>
      )}
    </div>
  )
}

/** The plan: one short row per question; each row's tiles are the answer. */
export function Plan({ rows }: { rows: { title: string; children: ReactNode }[] }) {
  return (
    <div className="rp-rows">
      {rows.map((r) => (
        <Kept as="div" corner key={r.title} k={`row:${r.title}`}>
          <Ed k={`${r.title}:title`} text={r.title} as="h3" />
          {r.children}
        </Kept>
      ))}
    </div>
  )
}

/** One topic after the cover; `page` starts it on a new printed page. */
export function Topic({ title, page, children }: { title: string; page?: boolean; children: ReactNode }) {
  return (
    <section className={page ? 'rp-topic rp-page' : 'rp-topic'}>
      <Ed k="title" text={title} as="h2" className="rp-h2" />
      <div className="rp-body">{children}</div>
    </section>
  )
}
