import {
  type BoardRow,
  type Draft,
  type Group,
  type OwnBlock,
  ReportBlockKind,
  insertAfter,
} from './report-store'

export const resetSection = (d: Draft, id: string): Draft => {
  const off = { ...d.off }
  delete off[id]
  const order = { ...d.order }
  delete order[id]
  return {
    ...d,
    hidden: d.hidden.filter((x) => x !== id),
    off,
    order,
    text: Object.fromEntries(Object.entries(d.text).filter(([k]) => !k.startsWith(`${id}/`))),
  }
}

export const toggleHidden = (d: Draft, id: string): Draft => ({
  ...d,
  hidden: d.hidden.includes(id) ? d.hidden.filter((x) => x !== id) : [...d.hidden, id],
})

export const removeOwnBlock = (d: Draft, id: string): Draft => {
  const own = { ...d.own }
  delete own[id]
  return {
    ...d,
    own,
    cover: d.cover.filter((x) => x !== id),
    later: d.later.filter((x) => x !== id),
  }
}

export type NewBlockTitles = { poolLabel: string; boardTitle?: string }

export const newBlockTitle = (kind: ReportBlockKind, titles: NewBlockTitles) =>
  ({
    note: 'Notes',
    list: `Our ${titles.poolLabel}`,
    map: 'Map',
    check: 'Checklist',
    board: titles.boardTitle ?? 'Plan',
  })[kind]

export const copyRows = (rows: BoardRow[] | undefined) =>
  rows?.map((r) => ({ ...r, items: [...r.items] }))

export type NewBlock = {
  id: string
  kind: ReportBlockKind
  title: string
  group: Group
  after: string | undefined
  placed: string[]
  rows?: BoardRow[]
}

export const addOwnBlock = (d: Draft, b: NewBlock): Draft => {
  const rows = b.kind === ReportBlockKind.board ? copyRows(b.rows) : undefined
  const block: OwnBlock = {
    kind: b.kind,
    title: b.title,
    text: '',
    items: [],
    map: '',
    ...(rows && { rows }),
  }
  return {
    ...d,
    [b.group]: insertAfter(b.placed, b.after, b.id),
    own: { ...d.own, [b.id]: block },
  }
}
