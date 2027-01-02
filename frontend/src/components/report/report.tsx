import { type ReactNode, useContext, useState } from 'react'
import { LICENCE, riotNotice, TEAM_MARKS } from '@/lib/text/notices'
import { windowLabel } from '@/lib/nav/window'
import { GREY_UNDER } from '@/lib/stats/shapes'
import { shortDate } from '@/lib/text/history-text'
import { useLinks } from '@/hooks/address/use-links'
import { useTeamList } from '@/hooks/data/use-teams'
import { ScopeMark } from '@/components/app/sidebar/scope-mark'
import { COVER } from '@/lib/report/draft-ops'
import { EditorCtx } from '@/components/report/editor/dnd'
import { Ed } from '@/components/report/editor/kept'
import { EditToggle } from '@/components/report/editor/report-editor'
import { FormCode } from '@/components/shared/charts/form-code'
import { GoLink } from '@/components/shared/layout/go'
import { TeamTag } from '@/components/teams/team-tag'
import { Button } from '@/components/ui/button'

type WindowList = { window?: { key: string } }

type ReportMetaInput = {
  team: string
  opponent?: string
  window?: string
  filters?: WindowList
  used?: string
}

export function useReportMeta({ team, opponent, window, filters, used }: ReportMetaInput) {
  const { name } = useTeamList()
  const win = used ?? window ?? filters?.window?.key
  const [date] = useState(() => shortDate(new Date().toLocaleDateString('en-CA')))
  return {
    team: name(team),
    opponent: opponent ? name(opponent) : undefined,
    window: win ? windowLabel(win) : '',
    date,
  }
}

export type Meta = ReturnType<typeof useReportMeta>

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
          <ScopeMark size={32} />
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
type Form = { name: string; won: boolean[] }

type CoverProps = {
  kicker?: string
  team: string
  forTeam?: string
  tag?: string
  forTag?: string
  slug?: string
  forSlug?: string
  facts: Fact[]
  form?: Form[]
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
  form = [],
  hero,
  children,
}: CoverProps) {
  const picture = useOnCover(COVER.picture.id)
  const numbers = useOnCover(COVER.facts.id)
  const editing = useContext(EditorCtx)?.editing
  const links = useLinks()
  return (
    <section className="rp-cover">
      <header className="rp-head">
        {hero && picture && (
          <div className="rp-hero scatter-r" aria-hidden>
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
        {numbers && form.some((f) => f.won.length > 0) && (
          <div className="rp-form">
            {form.map((f) => (
              <div key={f.name}>
                <span>{f.name}</span>
                <FormCode won={f.won} />
              </div>
            ))}
          </div>
        )}
      </header>
      <p className="rp-key">Faded: fewer than {GREY_UNDER}</p>
      {children}
    </section>
  )
}
