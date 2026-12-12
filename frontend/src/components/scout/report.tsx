import type { ReactNode } from 'react'
import { useTeams } from '@/api/generated'
import { useSheetTheme } from '@/lib/report-store'
import { cn } from '@/lib/utils'
import { windowLabel } from '@/lib/window'
import { Ed, EditToggle, Kept, useKept } from './report-editor'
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

/** Screen-only controls: print or save as PDF (the main route), the server PDF as the second choice. */
export function ReportActions({ pdf }: { pdf: string }) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => globalThis.print()} className="rounded-md bg-primary px-3 py-1 text-label font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring">
        Print / Save as PDF
      </button>
      <SheetThemePicker />
      <EditToggle />
      <a href={pdf} target="_blank" rel="noreferrer" className="rounded-md border border-input px-3 py-1 text-label text-foreground row-live focus-visible:outline-2 focus-visible:outline-ring">
        Download server PDF
      </a>
      <span className="text-label text-faint">The server PDF is the unedited data version; Print keeps your edits.</span>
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
${dark ? `  background: ${DARK_PAGE[document.documentElement.dataset.game ?? ''] ?? '#0e1624'};\n` : ''}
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

/** Page 1: who, for whom, over what; the hero sits at the right, dimmed. */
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
        <div className="relative mt-1.5 flex items-center gap-3">
          {tag && <TeamTag tag={tag} current />}
          <Ed k="title" text={team} as="h1" className="rp-title mt-0!" />
        </div>
        <p className="rp-for">
          Scouted for {forTag ? <TeamTag tag={forTag} name={forTeam} className="font-semibold text-foreground" /> : <strong>{forTeam}</strong>}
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

/** `rest` is the sentence around the evidence; `evidence` holds the x/n figures, which stay data. */
export type Tendency = { icon?: ReactNode; lead: string; rest: string; evidence: ReactNode }

/** The 3 to 5 habits, each a sentence with its sample. */
export function Tendencies({ items }: { items: Tendency[] }) {
  const { off } = useKept()
  const shown = items.slice(0, 5)
  const live = shown.filter((t) => !off(t.lead))
  return (
    <div className="rp-block">
      <Ed k="title" text="Key tendencies" as="h2" className="rp-h2" />
      {items.length === 0 ? (
        <Ed k="none" text="No habit stands out in this window: the picks and bans are spread out." as="p" className="text-muted-foreground" />
      ) : (
        <ol className="rp-tend">
          {shown.map((t) => (
            <Kept key={t.lead} k={t.lead}>
              <span className="rp-num">{live.includes(t) ? live.indexOf(t) + 1 : '–'}</span>
              <span className="rp-ico">{t.icon}</span>
              <span>
                <Ed k={`${t.lead}:lead`} text={t.lead} as="strong" />{' '}
                <span className="text-muted-foreground">
                  <Ed k={`${t.lead}:rest`} text={t.rest} /> {t.evidence}
                </span>
              </span>
            </Kept>
          ))}
        </ol>
      )}
    </div>
  )
}

/** The plan: columns of short answers to what to do about it. */
export function Plan({ cols }: { cols: { title: string; sub: string; children: ReactNode }[] }) {
  const { editing, off } = useKept()
  const count = cols.filter((c) => editing || !off(`col:${c.title}`)).length
  return (
    <div className="rp-block">
      <Ed k="title" text="The plan" as="h2" className="rp-h2" />
      <div className="rp-plan" style={{ gridTemplateColumns: `repeat(${Math.max(count, 1)}, minmax(0, 1fr))` }}>
        {cols.map((c) => (
          <Kept as="div" corner key={c.title} k={`col:${c.title}`}>
            <Ed k={`${c.title}:title`} text={c.title} as="h3" />
            <Ed k={`${c.title}:sub`} text={c.sub} as="p" />
            {c.children}
          </Kept>
        ))}
      </div>
    </div>
  )
}

/** One topic after the cover; `page` starts it on a new printed page. */
export function Topic({ title, sub, page, children }: { title: string; sub?: string; page?: boolean; children: ReactNode }) {
  return (
    <section className={page ? 'rp-topic rp-page' : 'rp-topic'}>
      <Ed k="title" text={title} as="h2" className="rp-h2 rp-h2-lg" />
      {sub && <Ed k="sub" text={sub} as="p" className="rp-sub" />}
      <div className="rp-body">{children}</div>
    </section>
  )
}
