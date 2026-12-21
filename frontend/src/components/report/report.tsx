import type { CSSProperties, ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { LICENCE, riotNotice, TEAM_MARKS } from '@/lib/text/notices'
import { type SlotKind, useSheetTheme } from '@/lib/report/report-store'
import { cn } from '@/lib/utils'
import { windowLabel } from '@/lib/nav/window'
import { Share } from '@/components/shared/share'
import { useTeamList } from '@/hooks/use-teams'
import { Ed, EditToggle, Kept, KeptTile, TileList } from './report-editor'
import { TeamTag } from '@/components/teams/team-tag'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

type WindowList = { window?: { key: string } }

export function useReportMeta(
  team: string,
  opponent: string | undefined,
  window: string | undefined,
  f: WindowList | undefined,
  used?: string,
) {
  const { name } = useTeamList()
  const win = used ?? window ?? f?.window?.key
  const date = new Date().toLocaleDateString('en-CA')
  return {
    team: name(team),
    opponent: opponent ? name(opponent) : undefined,
    window: win ? windowLabel(win) : '',
    date,
  }
}

export type Meta = ReturnType<typeof useReportMeta>

type ReportActionsProps = { ready?: boolean }

export function ReportActions({ ready = true }: ReportActionsProps) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <Button
        disabled={!ready}
        onClick={() => globalThis.print()}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-primary px-3 text-label font-medium"
      >
        Print / Save as PDF
      </Button>
      <SheetThemePicker />
      <EditToggle />
    </div>
  )
}

function SheetThemePicker() {
  const theme = useSheetTheme((s) => s.theme)
  const set = useSheetTheme((s) => s.set)
  return (
    <ToggleGroup
      value={[theme]}
      aria-label="Sheet colours"
      className="inline-flex h-8 items-center rounded-md border border-input p-0.5"
    >
      {(['light', 'dark'] as const).map((t) => (
        <ToggleGroupItem
          key={t}
          value={t}
          onClick={() => set(t)}
          className={cn(
            'h-full rounded-[4px] px-2.5 text-label focus-visible:outline-2 focus-visible:outline-ring',
            theme === t
              ? 'bg-secondary font-medium text-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {t === 'light' ? 'Light sheet' : 'Dark sheet'}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

const DARK_PAGE: Record<string, string> = { lol: '#0a1428', val: '#0f1923' }

const boxStyle = (box: string, dark: boolean) =>
  `color: ${dark ? '#a7b0bc' : '#586372'}; border-${box.startsWith('top') ? 'bottom' : 'top'}: 1px solid ${dark ? '#3c4a60' : '#d8dee5'};` +
  (box.startsWith('top')
    ? ' font: 500 7.5pt "Inter Variable", sans-serif; vertical-align: bottom; padding-bottom: 3mm;'
    : '')

const pageBoxes = (
  meta: Meta,
  credit: string,
  app: string,
  dark: boolean,
) => `@media print { @page {
${dark ? `  background: ${DARK_PAGE[document.documentElement.dataset.game ?? ''] ?? '#0e1624'};` : '  background-color: #fff;'}
  @top-left { content: ${JSON.stringify(meta.opponent ? `${meta.team} vs ${meta.opponent}` : meta.team)}; }
  @top-right { content: ${JSON.stringify(`${meta.window} · generated ${meta.date}`)}; }
  @bottom-left { content: ${JSON.stringify(`${riotNotice(app)} ${credit} ${LICENCE}`)}; }
${['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((box) => `  @${box} { ${boxStyle(box, dark)} }`).join('\n')}
}${dark ? ' html, body { background: transparent !important; }' : ''} }`

type PaperProps = {
  meta: Meta
  credit: string
  app: string
  line?: string
  children: ReactNode
}

export function Paper({ meta, credit, app, line, children }: PaperProps) {
  const theme = useSheetTheme((s) => s.theme)
  return (
    <article className="paper" data-sheet={theme} aria-label="Match report">
      <style>{pageBoxes(meta, line ? `${credit} ${line}.` : credit, app, theme === 'dark')}</style>
      {children}
      <div className="rp-foot">
        <p>{riotNotice(app)}</p>
        <p>
          {credit} {LICENCE} {line && `${line}. `}
          {TEAM_MARKS} Every figure is a share with x/n: the count and the sample behind it.
        </p>
      </div>
    </article>
  )
}

type Fact = { label: string; value: ReactNode }

type CoverProps = {
  kicker?: string
  team: string
  forTeam?: string
  tag?: string
  forTag?: string
  slug?: string
  forSlug?: string
  facts: Fact[]
  hero?: ReactNode
  children: ReactNode
}

export function Cover({
  team,
  forTeam,
  tag,
  forTag,
  slug,
  forSlug,
  facts,
  hero,
  children,
}: CoverProps) {
  return (
    <section className="rp-cover">
      <header className="rp-head">
        {hero && (
          <div className="rp-hero" aria-hidden>
            {hero}
          </div>
        )}
        <div className="rp-who">
          <div>
            {tag && <TeamTag tag={tag} slug={slug} current />}
            <Ed k="title" text={team} as="h1" className="rp-title" />
          </div>
          {forTeam && (
            <div>
              <span className="rp-vs">vs</span>
              {forTag ? (
                <TeamTag tag={forTag} slug={forSlug} name={forTeam} className="rp-foe" />
              ) : (
                <strong className="rp-foe">{forTeam}</strong>
              )}
            </div>
          )}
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

type TileProps = {
  k: string
  icon: ReactNode
  label?: string
  name: string
  sub?: ReactNode
  rate?: ShareValue
  unit?: string
  drag?: { name: string; kind?: SlotKind }
}

export function Tile({ k, icon, label, name, sub, rate, unit = 'rounds', drag }: TileProps) {
  return (
    <KeptTile k={k} label={name} drag={drag} rate={rate} unit={unit} className="rp-tile">
      {label && <span className="rp-lab">{label}</span>}
      <span className="rp-ico">{icon}</span>
      <strong className="rp-name">{name}</strong>
      {sub && <span className="rp-note">{sub}</span>}
      {rate && (
        <span className="rp-val">
          <Share share={rate} unit={unit} percent />
        </span>
      )}
    </KeptTile>
  )
}

type TilesProps = { cols?: number; children: ReactNode }

export function Tiles({ cols = 5, children }: TilesProps) {
  return (
    <ul className="rp-grid" style={{ '--cols': cols } as CSSProperties}>
      <TileList>{children}</TileList>
    </ul>
  )
}

export type Tendency = {
  icon: ReactNode
  label: string
  name: string
  sub?: ReactNode
  rate: ShareValue
  unit?: string
  drag?: { name: string; kind?: SlotKind }
}

type TendenciesProps = { items: Tendency[] }

export function Tendencies({ items }: TendenciesProps) {
  const shown = items.slice(0, 5)
  return (
    <div className="rp-block">
      <Ed k="title" text="Main calls" as="h2" className="rp-h2" />
      {items.length === 0 ? (
        <Ed
          k="none"
          text="No habit stands out in this window."
          as="p"
          className="mt-3 text-muted-foreground"
        />
      ) : (
        <Tiles>
          {shown.map((t) => (
            <Tile
              key={t.label + t.name}
              k={t.label + t.name}
              icon={t.icon}
              label={t.label}
              name={t.name}
              sub={t.sub}
              rate={t.rate}
              unit={t.unit}
              drag={t.drag}
            />
          ))}
        </Tiles>
      )}
    </div>
  )
}

type PlanRow = { title: string; children: ReactNode }

type PlanProps = { rows: PlanRow[] }

export function Plan({ rows }: PlanProps) {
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

type TopicProps = {
  title: string
  page?: boolean
  children: ReactNode
}

export function Topic({ title, page, children }: TopicProps) {
  return (
    <section className={page ? 'rp-topic rp-page' : 'rp-topic'}>
      <Ed k="title" text={title} as="h2" className="rp-h2" />
      <div className="rp-body">{children}</div>
    </section>
  )
}
