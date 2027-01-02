import {
  type Layout,
  type OwnBlock,
  addToken,
  ordered,
  placePin,
  moveOnto,
  removeToken,
  reorderIn,
} from '@/lib/report/report-store'
import { tokenMove, type Spot } from './dnd'

export const CANNOT_MOVE =
  'Cannot move there: the row is full, holds it already or takes another kind.'

type Point = { x: number; y: number }
type Box = { left: number; top: number; width: number; height: number }

type DropState = Pick<Layout, 'own' | 'order' | 'sections'>

export type DropInput = {
  state: DropState
  byKeys: boolean
  leftBoard: (block: string) => boolean
  miniAt: () => Point | undefined
  miniBox: Box
}

type DropResult = {
  say?: string
  own?: { block: string; patch: Partial<OwnBlock> }
  order?: { section: string; stored: string[] }
  sections?: string[]
  add?: { spot: NewSpot; before?: string }
  focus?: { block: string; row: string; name: string }
}

type TokenSpot = Extract<Spot, { type: 'token' }>
type PinSpot = Extract<Spot, { type: 'pin' }>
type CopySpot = Extract<Spot, { type: 'copy' }>
type SectionSpot = Extract<Spot, { type: 'section' }>
type NewSpot = Extract<Spot, { type: 'new' }>
type SlotSpot = Extract<Spot, { type: 'row' | 'token' }>

export const fractionIn = (at: Point | undefined, box: Box): Point => ({
  x: at ? (at.x - box.left) / box.width : 0.5,
  y: at ? (at.y - box.top) / box.height : 0.5,
})

const isSlot = (o: Spot): o is SlotSpot => o.type === 'row' || o.type === 'token'

const placeOf = (list: string[], key: string) => `place ${list.indexOf(key) + 1} of ${list.length}.`

function dropToken(a: TokenSpot, o: Spot | undefined, input: DropInput): DropResult | undefined {
  const rows = input.state.own[a.block]?.rows ?? []
  if (!o) {
    if (!input.leftBoard(a.block)) return { say: CANNOT_MOVE }
    return {
      own: { block: a.block, patch: { rows: removeToken(rows, a.row, a.index) } },
      say: `${a.name} removed from ${a.label}.`,
    }
  }
  if (!isSlot(o)) return undefined
  if (o.type === 'token' && o.row === a.row && o.index === a.index)
    return { say: `${a.name} stays in ${a.label}, place ${a.index + 1}.` }
  const to = {
    row: o.row,
    index: o.type === 'token' ? o.index : (rows.find((r) => r.id === o.row)?.items.length ?? 0),
  }
  const [next, say] = tokenMove(rows, { row: a.row, index: a.index }, to)
  if (next === rows) return { say }
  return {
    say,
    own: { block: a.block, patch: { rows: next } },
    focus: input.byKeys ? { block: a.block, row: to.row, name: a.name } : undefined,
  }
}

function dropPin(a: PinSpot, input: DropInput): DropResult {
  const pins = input.state.own[a.block]?.pins ?? []
  return {
    own: { block: a.block, patch: { pins: pins.filter((_, i) => i !== a.index) } },
    say: `${a.name} removed from the map.`,
  }
}

function dropOnMap(
  a: PinSpot | (CopySpot & { name: string }),
  block: string,
  input: DropInput,
): DropResult {
  const { x, y } = fractionIn(input.miniAt(), input.miniBox)
  const pins = input.state.own[block]?.pins ?? []
  return {
    own: {
      block,
      patch: {
        pins: placePin(pins, { name: a.name, x, y }, a.type === 'pin' ? a.index : undefined),
      },
    },
    say: `${a.name} placed on the map.`,
  }
}

function reorderCopy(a: CopySpot, o: CopySpot, input: DropInput): DropResult | undefined {
  const { list, keys, section, key } = a
  if (!list || !keys || section === undefined || key === undefined || o.key === undefined)
    return undefined
  if (o.key === key) return { say: `${a.label} stays in place.` }
  const stored = reorderIn(input.state.order?.[section], keys, key, o.key)
  return {
    order: { section, stored },
    say: `${a.label}: ${placeOf(ordered(keys, stored), key)}`,
  }
}

function dropCopyOnSlot(a: CopySpot & { name: string }, o: SlotSpot, input: DropInput): DropResult {
  const rows = input.state.own[o.block]?.rows ?? []
  const next = addToken(rows, {
    row: o.row,
    name: a.name,
    index: o.type === 'token' ? o.index : undefined,
    badge: a.badge,
  })
  if (next === rows) return { say: CANNOT_MOVE }
  const target = next.find((r) => r.id === o.row)
  const say = target
    ? `${a.name}: ${target.label}, ${target.items.indexOf(a.name) + 1} of ${target.items.length}.`
    : undefined
  return { own: { block: o.block, patch: { rows: next } }, say }
}

function dropSection(a: SectionSpot, o: Spot | undefined, input: DropInput): DropResult {
  const { sections } = input.state
  if (o?.type !== 'section' || o.id === a.id) return { say: `${a.label} stays where it was.` }
  const next = moveOnto(sections, a.id, o.id)
  return { sections: next, say: `${a.label}: ${placeOf(next, a.id)}` }
}

const dropNew = (a: NewSpot, o: Spot | undefined): DropResult =>
  o?.type === 'section' || o?.type === 'sheet'
    ? {
        add: { spot: a, before: o.type === 'section' ? o.id : undefined },
        say: `${a.label} added to the sheet.`,
      }
    : { say: `${a.label} was not added.` }

const hasName = (a: CopySpot): a is CopySpot & { name: string } => !!a.name

export function planDrop(a: Spot, o: Spot | undefined, input: DropInput): DropResult | undefined {
  if (a.type === 'section') return dropSection(a, o, input)
  if (a.type === 'new') return dropNew(a, o)
  if (a.type === 'token') return dropToken(a, o, input)
  if (a.type === 'pin' && !o) return dropPin(a, input)
  if (!o) return { say: `${a.label} put back where it was.` }
  if (o.type === 'mini' && a.type === 'pin' && a.name) return dropOnMap(a, o.block, input)
  if (o.type === 'mini' && a.type === 'copy' && hasName(a)) return dropOnMap(a, o.block, input)
  if (a.type !== 'copy') return undefined
  if (o.type === 'copy') {
    const moved = reorderCopy(a, o, input)
    if (moved) return moved
  }
  if (isSlot(o) && hasName(a)) return dropCopyOnSlot(a, o, input)
  return undefined
}
