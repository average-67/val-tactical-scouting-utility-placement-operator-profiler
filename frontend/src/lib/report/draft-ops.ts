import {
  type BoardRow,
  type Draft,
  type OwnBlock,
  ReportBlockKind,
  insertAfter,
} from './report-store'

export const resetSection = (d: Draft, id: string): Draft => {
  const off = { ...d.off }
  delete off[id]
  const order = { ...d.order }
  delete order[id]
  const size = { ...d.size }
  delete size[id]
  return {
    ...d,
    hidden: d.hidden.filter((x) => x !== id),
    off,
    order,
    size,
    text: Object.fromEntries(Object.entries(d.text).filter(([k]) => !k.startsWith(`${id}/`))),
  }
}

/** The parts of the cover a coach can take off; they are kept in `hidden` next to the sections. */
export const COVER = {
  sign: { id: 'cover:sign', label: 'Our sign' },
  picture: { id: 'cover:picture', label: 'Picture' },
  facts: { id: 'cover:facts', label: 'Key numbers' },
} as const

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
    sections: d.sections.filter((x) => x !== id),
  }
}

type NewBlockTitles = { poolLabel: string; boardTitle?: string }

export const newBlockTitle = (kind: ReportBlockKind, titles: NewBlockTitles) =>
  ({
    note: 'Notes',
    list: `Our ${titles.poolLabel}`,
    map: 'Map',
    check: 'Checklist',
    board: titles.boardTitle ?? 'Plan',
  })[kind]

const copyRows = (rows: BoardRow[] | undefined) => rows?.map((r) => ({ ...r, items: [...r.items] }))

type NewBlock = {
  id: string
  kind: ReportBlockKind
  title: string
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
    sections: insertAfter(b.placed, b.after, b.id),
    own: { ...d.own, [b.id]: block },
  }
}

export const copyOwnBlock = (d: Draft, id: string, copy: string, placed: string[]): Draft => {
  const b = d.own[id]
  return {
    ...d,
    sections: insertAfter(placed, id, copy),
    size: { ...d.size, ...(d.size[id] && { [copy]: d.size[id] }) },
    own: { ...d.own, [copy]: { ...b, ...(b.rows && { rows: copyRows(b.rows) }) } },
  }
}

export const blankDraft = (d: Draft, known: string[]): Draft => ({
  ...d,
  sections: [],
  size: {},
  own: {},
  hidden: known,
})
