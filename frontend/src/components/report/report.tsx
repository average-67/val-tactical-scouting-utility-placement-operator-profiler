import { type ReactNode, useContext, useEffect, useRef } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { LICENCE, riotNotice, TEAM_MARKS } from '@/lib/text/notices'
import type { Go } from '@/lib/nav/go'
import type { SlotKind } from '@/lib/report/report-store'
import { windowLabel } from '@/lib/nav/window'
import { GREY_UNDER, isFaded, isSmall, percentText, xOfN } from '@/lib/stats/shapes'
import { shortDate } from '@/lib/text/history-text'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import { useLinks } from '@/hooks/use-links'
import { useTeamList } from '@/hooks/use-teams'
import { ScopeMark } from '@/components/app/scope-mark'
import { followMask } from '@/components/page-head/head-mask'
import { COVER } from '@/lib/report/draft-ops'
import { EditorCtx } from './dnd'
import { Ed, KeptTile, SheetTitle, TileList } from './kept'
import { EditToggle } from './report-editor'
import { GoLink } from '@/components/shared/go'
import { TeamTag } from '@/components/teams/team-tag'
import { Button } from '@/components/ui/button'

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
  const date = shortDate(new Date().toLocaleDateString('en-CA'))
  return {
    team: name(team),
    opponent: opponent ? name(opponent) : undefined,
    window: win ? windowLabel(win) : '',
    date,
  }
}

export type Meta = ReturnType<typeof useReportMeta>

/** Buttons that need the edited sheet itself are drawn here, next to the others. */
export const EXTRA_ACTIONS = 'report-extra-actions'

type ReportActionsProps = { ready?: boolean }

export function ReportActions({ ready = true }: ReportActionsProps) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <Button disabled={!ready} onClick={() => globalThis.print()} className="h-8 px-3 text-label">
        Print
      </Button>
      <EditToggle />
      <span id={EXTRA_ACTIONS} className="contents" />
    </div>
  )
}

const boxStyle = (box: string) =>
  `color: #586372; border-${box.startsWith('top') ? 'bottom' : 'top'}: 1px solid #d8dee5;` +
  (box.startsWith('top')
    ? ' font: 500 7.5pt "JetBrains Mono Variable", monospace; vertical-align: bottom; padding-bottom: 3mm;'
    : '')

const pageBoxes = (meta: Meta, credit: string, app: string) => `@media print { @page {
  background-color: #fff;
  @top-left { content: ${JSON.stringify(meta.opponent ? `${meta.team} vs ${meta.opponent}` : meta.team)}; }
  @top-right { content: ${JSON.stringify(`${meta.window} · generated ${meta.date}`)}; }
  @bottom-left { content: ${JSON.stringify(`${riotNotice(app)} ${credit} ${LICENCE}`)}; }
${['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((box) => `  @${box} { ${boxStyle(box)} }`).join('\n')}
} }`

const useOnCover = (part: string) => !useContext(EditorCtx)?.draft.hidden.includes(part)

type PaperProps = {
  meta: Meta
  credit: string
  app: string
  line?: string
  children: ReactNode
}

export function Paper({ meta, credit, app, line, children }: PaperProps) {
  const sign = useOnCover(COVER.sign.id)
  return (
    <article className="paper" aria-label="Match report">
      <style>{pageBoxes(meta, line ? `${credit} ${line}.` : credit, app)}</style>
      {sign && (
        <div className="rp-sign">
          <ScopeMark size={28} />
          <strong>{app}</strong>
          <span>Match report, {meta.date}</span>
        </div>
      )}
      {children}
      <div className="rp-foot">
        <p>{riotNotice(app)}</p>
        <p>
          {credit} {LICENCE} {line && `${line}. `}
          {TEAM_MARKS} Figures are x of n.
        </p>
      </div>
    </article>
  )
}

type Fact = { label: string; value: string }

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
  const picture = useOnCover(COVER.picture.id)
  const numbers = useOnCover(COVER.facts.id)
  const editing = useContext(EditorCtx)?.editing
  const links = useLinks()
  const art = useRef<HTMLDivElement>(null)
  useEffect(() => (art.current ? followMask(art.current) : undefined), [picture])
  return (
    <section className="rp-cover">
      <header className="rp-head">
        {hero && picture && (
          <div ref={art} className="rp-hero" aria-hidden>
            {hero}
          </div>
        )}
        <div className="rp-who">
          <div>
            {tag && <TeamTag tag={tag} slug={slug} current />}
            <Ed
              k="title"
              text={team}
              as="h2"
              go={slug ? links.team(slug) : undefined}
              className="rp-title"
            />
          </div>
          {forTeam && (
            <div>
              <span className="rp-vs">vs</span>
              {forTag ? (
                <TeamTag
                  tag={forTag}
                  slug={forSlug}
                  name={
                    <GoLink go={forSlug && !editing ? links.team(forSlug) : undefined}>
                      {forTeam}
                    </GoLink>
                  }
                  className="rp-foe"
                />
              ) : (
                <strong className="rp-foe">{forTeam}</strong>
              )}
            </div>
          )}
        </div>
        {numbers && (
          <dl className="rp-facts">
            {facts.map((f) => (
              <div key={f.label}>
                <Ed k={`fact:${f.label}`} text={f.label} as="dt" />
                <Ed k={`value:${f.label}`} text={f.value} as="dd" />
              </div>
            ))}
          </dl>
        )}
      </header>
      <p className="rp-key">Faded: fewer than {GREY_UNDER}</p>
      {children}
    </section>
  )
}

type RateProps = { share: ShareValue; unit: string; value?: string }

/** The figure on a tile: the percent (or the measure) large, its games small, and the same share drawn. */
function Rate({ share, unit, value }: RateProps) {
  const { count, total } = share
  const big = value ?? (isSmall(share) ? undefined : percentText(share))
  return (
    <span className="rp-val">
      {big && <b>{big}</b>}
      <span className={big ? undefined : 'rp-few'}>
        {value && count === total ? unitCount(total, unit) : xOfN(share, unit)}
      </span>
      {!value && (
        <span className="rp-bar" aria-hidden>
          <i
            className={cn(isFaded(share) && 'opacity-few')}
            style={{ width: `${(100 * count) / total}%` }}
          />
        </span>
      )}
    </span>
  )
}

export type TileLook = {
  /** A picture that fills the tile; `icon` then sits on it. */
  art?: ReactNode
  icon?: ReactNode
  ban?: boolean
  label?: string
  name: string
  sub?: ReactNode
  /** A measure shown in place of the percent. */
  value?: string
  rate?: ShareValue
  unit?: string
  drag?: { name: string; kind?: SlotKind }
  link?: Go
}

export function Tile({
  k,
  art,
  icon,
  ban,
  label,
  name,
  sub,
  value,
  rate,
  unit = 'rounds',
  drag,
  link,
}: TileLook & { k: string }) {
  return (
    <KeptTile
      k={k}
      label={name}
      drag={drag}
      rate={rate}
      unit={unit}
      className={cn('rp-tile', art && 'rp-art', ban && 'rp-ban')}
    >
      {art && <span className="rp-pic">{art}</span>}
      {label && <Ed k={`${k}:label`} text={label} className="rp-lab" />}
      {icon && <span className="rp-ico">{icon}</span>}
      <Ed k={`${k}:name`} text={name} as="strong" go={link} className="rp-name" />
      {typeof sub === 'string' ? (
        <Ed k={`${k}:sub`} text={sub} className="rp-note" />
      ) : (
        sub && <span className="rp-note">{sub}</span>
      )}
      {rate && <Rate share={rate} unit={unit} value={value} />}
    </KeptTile>
  )
}

type TilesProps = { children: ReactNode }

export function Tiles({ children }: TilesProps) {
  return (
    <ul className="rp-grid">
      <TileList>{children}</TileList>
    </ul>
  )
}

export type Tendency = TileLook & { label: string; rate: ShareValue }

type TendenciesProps = { items: Tendency[] }

export function Tendencies({ items }: TendenciesProps) {
  const shown = items.slice(0, 5)
  return (
    <div className="rp-block rp-tall">
      <SheetTitle text="Main calls" />
      {items.length === 0 ? (
        <Ed k="none" text="No habit stands out." as="p" className="mt-3 text-muted-foreground" />
      ) : (
        <Tiles>
          {shown.map((t) => (
            <Tile key={t.label + t.name} k={t.label + t.name} {...t} />
          ))}
        </Tiles>
      )}
    </div>
  )
}
