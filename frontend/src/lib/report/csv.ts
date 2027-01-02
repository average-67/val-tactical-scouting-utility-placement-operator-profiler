import type { Share } from '@/api/generated'
import { type Draft, ordered } from '@/lib/report/report-store'
import { xOfN } from '@/lib/stats/shapes'

type Part = { k?: string; text?: string }
export type BlockRow = {
  keys?: string[]
  list?: string
  item: string
  itemKey?: string
  detail?: string | Part[]
  share?: Share | null
  unit?: string
}
export type Exported = { title: string; rows: BlockRow[] }

export const cell = (v: string | number | undefined) => {
  const s = String(v ?? '')
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export const toCsv = (lines: (string | number | undefined)[][]) =>
  lines.map((l) => l.map(cell).join(',')).join('\r\n') + '\r\n'

function ownRows(b: NonNullable<Draft['own'][string]>): BlockRow[] {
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

function asDragged(rows: BlockRow[], stored: string[] = []) {
  const lists = [...new Set(rows.map((r) => r.list))]
  const heads = ordered(
    rows.flatMap((r) => r.keys?.slice(0, 1) ?? []),
    stored,
  )
  const within = (r: BlockRow) => {
    const at = stored.indexOf(r.keys?.[1] ?? '')
    return at < 0 ? stored.length : at
  }
  return rows.toSorted(
    (a, b) =>
      lists.indexOf(a.list) - lists.indexOf(b.list) ||
      heads.indexOf(a.keys?.[0] ?? '') - heads.indexOf(b.keys?.[0] ?? '') ||
      within(a) - within(b),
  )
}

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
    for (const r of asDragged(src.rows, draft.order?.[id])) {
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
