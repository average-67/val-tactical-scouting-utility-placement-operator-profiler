import type { Share } from '@/api/generated'
import type { Draft } from '@/lib/report/report-store'
import { xOfN } from '@/lib/stats/shapes'

/** The spreadsheet form of a block: one row per line, the number split into count and total with its sample text. */
type Part = { k?: string; text?: string }
export type BlockRow = {
  keys?: string[]
  item: string
  /** The key of the item's edited text, when it is not the last key's name. */
  itemKey?: string
  detail?: string | Part[]
  share?: Share | null
  unit?: string
}
export type Exported = { title: string; rows: BlockRow[] }

/** A cell is quoted when needed, and one that starts like a formula is made text so a spreadsheet never runs it. */
export const cell = (v: string | number | undefined) => {
  const s = String(v ?? '')
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export const toCsv = (lines: (string | number | undefined)[][]) =>
  lines.map((l) => l.map(cell).join(',')).join('\r\n') + '\r\n'

/** What a coach's own block holds, as rows. */
export function ownRows(b: NonNullable<Draft['own'][string]>): BlockRow[] {
  if (b.kind === 'note') return b.text ? [{ item: b.text }] : []
  if (b.kind === 'list') return b.items.map((item) => ({ item }))
  if (b.kind === 'check')
    return b.items.map((item) => ({ item, detail: b.checked?.includes(item) ? 'done' : 'open' }))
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
 * The sheet as a table, from the same blocks, in the coach's order: hidden blocks and kept-off items stay out, the coach's edited texts are used, own blocks come as they are.
 * `order` is the ids on the sheet; `known` the data blocks by id.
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
    const src = own ? { title: own.title, rows: ownRows(own) } : known[id]
    if (!src) continue
    const said = ({ k, text }: Part) => (text && k && draft.text[`${id}/${k}`]) || text
    const title = draft.text[`${id}/title`] ?? src.title
    for (const r of src.rows) {
      if (r.keys?.some((k) => draft.off[id]?.includes(k))) continue
      lines.push([
        title,
        said({ k: r.itemKey ?? `${r.keys?.at(-1)}:name`, text: r.item }),
        typeof r.detail === 'object'
          ? r.detail.map(said).filter(Boolean).join(' - ') || undefined
          : r.detail,
        r.share?.count,
        r.share?.total,
        r.share ? xOfN(r.share, r.unit) : undefined,
      ])
    }
  }
  if (line) lines.push(['Source', line])
  return toCsv(lines)
}
