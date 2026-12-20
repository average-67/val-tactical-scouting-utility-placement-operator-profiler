import type { Share, SheetMap } from '@/api/generated'
import { mapTitle } from '@/lib/text/format'
import { type Draft, ordered } from './report-store'

export const GRID_LINE = 'Official Riot Esports Data powered by GRID'
// shortcut: the contract does not say which games are Open Access, so the line is always on. Upgrade: a contract field replaces this constant.
export const USES_OPEN_ACCESS = true
/** The data line for the printout and the CSV: only when the numbers include Open Access games. */
export const dataLine = () => (USES_OPEN_ACCESS ? GRID_LINE : undefined)

/** One spreadsheet line: the number split into count and total. */
export type BlockRow = {
  key: string
  item: string
  detail?: string
  share?: Share
}
export type Exported = { title: string; rows: BlockRow[] }

/** The slot id of a finding: the keep/reorder key on the sheet. */
export const findingKey = (f: { map: string; label: string }) => `${f.map}:${f.label}`

/** The data blocks of the sheet as rows, by section id; keys are the ones the page keeps and orders by. */
export function knownBlocks(
  maps: SheetMap[],
  findings: { map: string; label: string; count: number; total: number }[],
  tendencies: { key: string; label: string; name: string; rate: Share }[],
): Record<string, Exported> {
  return {
    tendencies: {
      title: 'Main calls',
      rows: tendencies.slice(0, 5).map((t) => ({
        key: t.key,
        item: t.name,
        detail: t.label,
        share: t.rate,
      })),
    },
    veto: {
      title: 'Their veto: share of series a map is banned',
      rows: maps
        .filter((m) => m.veto)
        .map((m) => ({
          key: `veto:${m.map}`,
          item: mapTitle(m.map),
          detail: 'banned (series)',
          share: m.veto?.bans ?? undefined,
        })),
    },
    maps: {
      title: 'Maps: their comp, our setups, the Operator',
      rows: maps.map((m) => ({
        key: `map:${m.map}`,
        item: mapTitle(m.map),
        detail: `Operator held by ${m.operator.main_holder ?? 'nobody'} (rounds); comp: ${m.comp?.comp?.join(', ') || 'none yet'}`,
        share: m.operator.hold ?? undefined,
      })),
    },
    findings: {
      title: 'Findings per map',
      rows: findings.map((f) => ({
        key: findingKey(f),
        item: f.label,
        detail: mapTitle(f.map),
        share: { count: f.count, total: f.total },
      })),
    },
  }
}

/** A cell is quoted when needed, and one that starts like a formula is made text so a spreadsheet never runs it. */
export const cell = (v: string | number | undefined) => {
  const s = String(v ?? '')
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export const toCsv = (lines: (string | number | undefined)[][]) =>
  lines.map((l) => l.map(cell).join(',')).join('\r\n') + '\r\n'

/** What a coach's own block holds, as rows. */
export function ownRows(b: NonNullable<Draft['own'][string]>): Omit<BlockRow, 'key'>[] {
  if (b.kind === 'note') return b.text ? [{ item: b.text }] : []
  if (b.kind === 'list') return b.items.map((item) => ({ item }))
  if (b.kind === 'check')
    return b.items.map((item) => ({
      item,
      detail: b.checked?.includes(item) ? 'done' : 'open',
    }))
  if (b.kind === 'board')
    return (b.rows ?? []).flatMap((r) =>
      r.items.map((item) => ({
        item,
        detail: [r.label, r.badges?.[item]].filter(Boolean).join(' - '),
      })),
    )
  return []
}

/**
 * The sheet as a table from the same blocks, in the coach's order: hidden blocks and kept-off items stay out, edited titles are used, own blocks come as they are.
 * `order` is the cover's ids then the later pages' ids.
 */
export function sheetCsv(
  draft: Draft,
  order: string[],
  known: Record<string, Exported>,
  line?: string,
) {
  const lines: (string | number | undefined)[][] = [
    ['Block', 'Item', 'Detail', 'Count', 'Total', 'Sample'],
  ]
  for (const id of order) {
    if (draft.hidden.includes(id)) continue
    const own = draft.own[id]
    const src = own
      ? { title: own.title, rows: ownRows(own).map((r) => ({ key: '', ...r })) }
      : known[id]
    if (!src) continue
    const title = draft.text[`${id}/title`] ?? src.title
    const keys = src.rows.map((r) => r.key)
    const byKey = new Map(src.rows.map((r) => [r.key, r]))
    for (const k of own ? keys : ordered(keys, draft.order?.[id])) {
      if (!own && draft.off[id]?.includes(k)) continue
      const r = byKey.get(k)
      if (!r) continue
      lines.push([
        title,
        r.item,
        r.detail,
        r.share?.count,
        r.share?.total,
        r.share ? `${r.share.count} of ${r.share.total}` : undefined,
      ])
    }
  }
  if (line) lines.push(['Source', line])
  return toCsv(lines)
}
