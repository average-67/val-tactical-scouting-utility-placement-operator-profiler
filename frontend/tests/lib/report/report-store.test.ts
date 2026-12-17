import { expect, test } from 'vitest'
import {
  type BoardRow,
  addToken,
  cleanDraft,
  draftKey,
  loadDraft,
  loadTemplates,
  saveDraft,
  withoutBadges,
  emptyDraft,
  dropSection,
  insertAfter,
  moveAcross,
  moveBy,
  moveOnto,
  moveToken,
  ordered,
  placePin,
  reconcile,
  removeToken,
  reorderIn,
} from '@/lib/report/report-store'

test('reconcile keeps stored order, drops gone sections, appends new ones, keeps own blocks', () => {
  expect(reconcile(['b', 'x', 'own1', 'a'], ['a', 'b', 'c'], { own1: {} })).toEqual([
    'b',
    'own1',
    'a',
    'c',
  ])
})

test('moveBy stops at the ends; moveOnto takes the target place', () => {
  expect(moveBy(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c'])
  expect(moveBy(['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'a', 'c'])
  expect(moveOnto(['a', 'b', 'c'], 'a', 'c')).toEqual(['b', 'c', 'a'])
  expect(moveOnto(['a', 'b', 'c'], 'c', 'a')).toEqual(['c', 'a', 'b'])
})

test('insertAfter puts a block after its neighbour, or at the end', () => {
  expect(insertAfter(['a', 'b'], 'a', 'n')).toEqual(['a', 'n', 'b'])
  expect(insertAfter(['a', 'b'], undefined, 'n')).toEqual(['a', 'b', 'n'])
})

const rows = (): BoardRow[] => [
  { id: 'bans', label: 'Bans', kind: 'entity', max: 3, items: ['Ahri', 'Azir'] },
  { id: 'picks', label: 'Picks', kind: 'entity', max: 2, items: ['Rell'] },
  { id: 'maps', label: 'Maps', kind: 'map', max: 3, items: ['bind'] },
]

test('moveToken reorders in a row and moves between rows of the same kind', () => {
  expect(moveToken(rows(), { row: 'bans', index: 0 }, { row: 'bans', index: 1 })[0].items).toEqual([
    'Azir',
    'Ahri',
  ])
  const moved = moveToken(rows(), { row: 'bans', index: 1 }, { row: 'picks', index: 0 })
  expect(moved[0].items).toEqual(['Ahri'])
  expect(moved[1].items).toEqual(['Azir', 'Rell'])
  expect(moveToken(rows(), { row: 'bans', index: 0 }, { row: 'picks', index: 9 })[1].items).toEqual(
    ['Rell', 'Ahri'],
  )
})

test('moveToken refuses a full row, another kind, a duplicate and a missing place', () => {
  const full = moveToken(rows(), { row: 'bans', index: 0 }, { row: 'picks', index: 0 })
  expect(moveToken(full, { row: 'bans', index: 0 }, { row: 'picks', index: 0 })).toBe(full)
  const r = rows()
  expect(moveToken(r, { row: 'bans', index: 0 }, { row: 'maps', index: 0 })).toBe(r)
  const dup = [...r.slice(0, 1), { ...r[1], items: ['Ahri'] }]
  expect(moveToken(dup, { row: 'bans', index: 0 }, { row: 'picks', index: 0 })).toBe(dup)
  expect(moveToken(r, { row: 'bans', index: 5 }, { row: 'picks', index: 0 })).toBe(r)
  expect(moveToken(r, { row: 'nope', index: 0 }, { row: 'picks', index: 0 })).toBe(r)
})

test('addToken appends unless the row is full or already has it; removeToken drops one', () => {
  expect(addToken(rows(), 'bans', 'Orianna')[0].items).toEqual(['Ahri', 'Azir', 'Orianna'])
  const r = rows()
  expect(addToken(r, 'bans', 'Ahri')).toBe(r)
  expect(addToken(r, 'picks', 'Ahri')[1].items).toEqual(['Rell', 'Ahri'])
  expect(addToken(addToken(r, 'picks', 'Ahri'), 'picks', 'Azir')[1].items).toEqual(['Rell', 'Ahri'])
  expect(removeToken(r, 'bans', 0)[0].items).toEqual(['Azir'])
})

test('moveAcross: own blocks cross between the cover and later pages; the ends stop', () => {
  expect(moveAcross({ cover: ['a', 'o'], later: ['b'] }, 'o', 1)).toEqual({
    cover: ['a'],
    later: ['o', 'b'],
  })
  expect(moveAcross({ cover: ['a'], later: ['o', 'b'] }, 'o', -1)).toEqual({
    cover: ['a', 'o'],
    later: ['b'],
  })
  expect(moveAcross({ cover: ['a', 'o'], later: ['b'] }, 'a', 1)).toEqual({
    cover: ['o', 'a'],
    later: ['b'],
  })
  const ends = { cover: ['o'], later: ['b'] }
  expect(moveAcross(ends, 'o', -1)).toBe(ends)
})

test('addToken copies a tile at a place with its x/n badge; the badge moves with the name and goes when it is removed', () => {
  const r = addToken(rows(), 'picks', 'Orianna', 0, '7/12')
  expect(r[1].items).toEqual(['Orianna', 'Rell'])
  expect(r[1].badges).toEqual({ Orianna: '7/12' })
  expect(addToken(r, 'picks', 'Azir', 0, '1/2')).toBe(r)
  const moved = moveToken(r, { row: 'picks', index: 0 }, { row: 'bans', index: 0 })
  expect(moved[0].badges).toEqual({ Orianna: '7/12' })
  expect(moved[1].badges).toEqual({})
  expect(removeToken(moved, 'bans', 0)[0].badges).toEqual({})
  expect(addToken(rows(), 'bans', 'Orianna')[0].badges).toBeUndefined()
})

test('ordered and reorderIn: stored order first, absent means data order, other lists keep theirs', () => {
  expect(ordered(['a', 'b', 'c'])).toEqual(['a', 'b', 'c'])
  expect(ordered(['a', 'b', 'c'], ['c', 'gone', 'a'])).toEqual(['c', 'a', 'b'])
  const stored = reorderIn(undefined, ['a', 'b', 'c'], 'c', 'a')
  expect(stored).toEqual(['c', 'a', 'b'])
  const both = reorderIn([...stored, 'x', 'y'], ['x', 'y'], 'y', 'x')
  expect(ordered(['a', 'b', 'c'], both)).toEqual(['c', 'a', 'b'])
  expect(ordered(['x', 'y'], both)).toEqual(['y', 'x'])
})

test('dropSection: data sections stay in their group; own blocks cross and land where the outline previews them', () => {
  const lists = { cover: ['a', 'o'], later: ['b', 'c'] }
  expect(dropSection(lists, 'c', 'b', false)).toEqual({ cover: ['a', 'o'], later: ['c', 'b'] })
  expect(dropSection(lists, 'a', 'b', false)).toBe(lists)
  expect(dropSection(lists, 'o', 'b', true)).toEqual({ cover: ['a'], later: ['b', 'o', 'c'] })
  expect(dropSection({ cover: ['a'], later: ['o', 'b'] }, 'o', 'a', true)).toEqual({
    cover: ['o', 'a'],
    later: ['b'],
  })
})

test('placePin keeps pins inside the image and moves one by index', () => {
  const pins = placePin(undefined, 'Sova', 1.4, -0.2)
  expect(pins).toEqual([{ name: 'Sova', x: 1, y: 0 }])
  expect(placePin(pins, 'Sova', 0.25, 0.5, 0)).toEqual([{ name: 'Sova', x: 0.25, y: 0.5 }])
  expect(placePin(pins, 'Jett', Number.NaN, 0.3)).toHaveLength(2)
})

test('a corrupt stored draft or template list loads as an empty, usable one', () => {
  localStorage.setItem(
    'd',
    JSON.stringify({
      cover: 'x',
      later: [1, 'b'],
      off: null,
      own: { a: { kind: 'note', title: 2 }, b: 'x', c: { kind: 'zzz' } },
      text: { t: 1, u: 'ok' },
    }),
  )
  const d = loadDraft('d')
  expect(d.cover).toEqual([])
  expect(d.later).toEqual(['b'])
  expect(d.off).toEqual({})
  expect(Object.keys(d.own)).toEqual(['a'])
  expect(d.own.a).toMatchObject({ kind: 'note', title: '', text: '', items: [], map: '' })
  expect(d.text).toEqual({ u: 'ok' })
  localStorage.setItem(
    'd',
    JSON.stringify({
      own: {
        b: {
          kind: 'board',
          rows: [{}, { id: 'r', label: 'R', kind: 'entity', max: 2, items: 'x' }],
          pins: [{ name: 'A', x: 0.5, y: 0.5 }, { x: 1 }],
          checked: {},
        },
      },
    }),
  )
  expect(loadDraft('d').own.b).toEqual({
    kind: 'board',
    title: '',
    text: '',
    items: [],
    map: '',
    checked: [],
    rows: [{ id: 'r', label: 'R', kind: 'entity', max: 2, items: [] }],
    pins: [{ name: 'A', x: 0.5, y: 0.5 }],
  })
  localStorage.setItem('d', 'null')
  expect(loadDraft('d')).toEqual(cleanDraft({}))
  localStorage.setItem('report-templates:t', JSON.stringify({ not: 'a list' }))
  expect(loadTemplates('t')).toEqual([])
  localStorage.setItem(
    'report-templates:t',
    JSON.stringify([{ name: 'A', layout: { cover: ['x'] } }, { name: 3 }, null]),
  )
  expect(loadTemplates('t')).toEqual([
    { name: 'A', layout: { cover: ['x'], later: [], hidden: [], off: {}, own: {} } },
  ])
})

test('a draft saved under the current key format loads, and the key is built the same way', () => {
  localStorage.clear()
  const saved = {
    cover: ['a'],
    later: ['b'],
    hidden: ['c'],
    off: {},
    own: {},
    text: { a: 'Hold B on Ascent' },
  }
  localStorage.setItem('report-draft:val:cloud9:sentinels:all', JSON.stringify(saved))
  localStorage.setItem(
    'report-draft:val:cloud9:sentinels:default',
    JSON.stringify({ ...saved, text: { a: 'default window' } }),
  )
  expect(draftKey('val', 'cloud9', 'sentinels', 'all')).toBe(
    'report-draft:val:cloud9:sentinels:all',
  )
  expect(draftKey('val', 'cloud9', 'sentinels')).toBe('report-draft:val:cloud9:sentinels:default')
  expect(loadDraft(draftKey('val', 'cloud9', 'sentinels', 'all'))).toEqual(saved)
  expect(loadDraft(draftKey('val', 'cloud9', 'sentinels')).text).toEqual({ a: 'default window' })
})

test('a template drops the x/n badges of board rows, a full storage reports that the draft was not saved', () => {
  const layout = {
    cover: [],
    later: [],
    hidden: [],
    off: {},
    own: {
      b: {
        kind: 'board' as const,
        title: 'Plan',
        text: '',
        items: [],
        map: '',
        rows: [
          {
            id: 'r',
            label: 'R',
            kind: 'entity' as const,
            max: 3,
            items: ['Jett'],
            badges: { Jett: '4/9 rounds' },
          },
        ],
      },
    },
  }
  expect(withoutBadges(layout).own.b.rows![0]).toEqual({
    id: 'r',
    label: 'R',
    kind: 'entity',
    max: 3,
    items: ['Jett'],
  })
  expect(saveDraft('k', emptyDraft())).toBe(true)
  const set = Storage.prototype.setItem
  Storage.prototype.setItem = () => {
    throw new DOMException('full', 'QuotaExceededError')
  }
  try {
    expect(saveDraft('k', emptyDraft())).toBe(false)
  } finally {
    Storage.prototype.setItem = set
  }
})

test('loadTemplates returns a stored template without the x/n badges of the report it came from', () => {
  const row = {
    id: 'r',
    label: 'R',
    kind: 'entity',
    max: 3,
    items: ['Jett'],
    badges: { Jett: '4/9 rounds' },
  }
  const layout = {
    cover: [],
    later: [],
    hidden: [],
    off: {},
    own: { b: { kind: 'board', title: 'Plan', text: '', items: [], map: '', rows: [row] } },
  }
  localStorage.setItem('report-templates:val', JSON.stringify([{ name: 't', layout }]))
  const own = loadTemplates('val')[0].layout.own
  expect(own.b.rows![0]).toEqual({ id: 'r', label: 'R', kind: 'entity', max: 3, items: ['Jett'] })
})

test('keeps the draft of a report for one team apart from one without your team', () => {
  expect(draftKey('val', 'cloud9', null, 'all')).toBe('report-draft:val:cloud9::all')
  expect(draftKey('val', 'cloud9', null)).not.toBe(draftKey('val', 'cloud9', 'none'))
})
