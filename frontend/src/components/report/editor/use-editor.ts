import type { CollisionDetection, DragEndEvent } from '@dnd-kit/core'
import { useLayoutEffect, useRef, useState } from 'react'
import { type OwnBlock, reconcile, insertAfter, useEditMode } from '@/lib/report/report-store'
import { addOwnBlock, newBlockTitle, toggleHidden } from '@/lib/report/draft-ops'
import {
  collide,
  focusToken,
  spot,
  type Api,
  type BoardDef,
  type Entity,
  type MapChoice,
  type SectionDef,
  type Spot,
} from './dnd'
import { planDrop } from './drop-plan'
import { useDraft } from './use-draft'
import { newId } from '@/components/report/sheet/section-frame'

type Corners = { left: number; top: number; width: number; height: number }

const centerOf = (box: Corners | null) =>
  box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : undefined

const isOverBoard = (point: { x: number; y: number }, block: string) =>
  document
    .elementsFromPoint(point.x, point.y)
    .some((el) => el.closest(`[data-board="${CSS.escape(block)}"]`))

type EditorInput = {
  storeKey: string
  sections: SectionDef[]
  pool: Entity[]
  poolLabel: string
  maps?: MapChoice[]
  board?: BoardDef
}

export function useEditor({ storeKey, sections, pool, poolLabel, maps, board }: EditorInput) {
  const editing = useEditMode((s) => s.editing)
  const [said, say] = useState('')
  const { draft, update, ...history } = useDraft(storeKey, editing, say)
  const [moving, setMoving] = useState<Spot | null>(null)
  const [picked, pick] = useState('')
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const collision: CollisionDetection = (args) => {
    pointer.current = args.pointerCoordinates
    return collide(args)
  }
  useLayoutEffect(() => () => useEditMode.getState().set(false), [])

  const defs = Object.fromEntries(sections.map((s) => [s.id, s]))
  const known = sections.map((s) => s.id)
  const order = reconcile(draft.sections, known, draft.own).filter(
    (id) => !draft.hidden.includes(id),
  )
  const setOrder = (shown: string[]) =>
    update((d) => ({ ...d, sections: [...shown, ...d.hidden.filter((id) => known.includes(id))] }))
  const add = (a: { kind?: OwnBlock['kind']; section?: string }, before?: string) => {
    const at = before ? order.indexOf(before) : order.length
    const after = order[at - 1]
    const put = (list: string[], id: string) =>
      at === 0 ? [id, ...list] : insertAfter(list, after, id)
    if (a.section) {
      const id = a.section
      update((d) => ({ ...toggleHidden(d, id), sections: put(order, id) }))
      return
    }
    if (!a.kind) return
    const kind = a.kind
    const id = newId()
    update((d) => ({
      ...addOwnBlock(d, {
        id,
        kind,
        title: newBlockTitle(kind, { poolLabel, boardTitle: board?.title }),
        after,
        placed: order,
        rows: board?.rows,
      }),
      sections: put(order, id),
    }))
  }
  const patchOwn = (id: string, p: Partial<OwnBlock>) =>
    update((d) => ({ ...d, own: { ...d.own, [id]: { ...d.own[id], ...p } } }))

  const onDragEnd = ({ active, over, activatorEvent }: DragEndEvent) => {
    setMoving(null)
    const a = spot(active)
    if (!a) return
    const point = pointer.current
    const result = planDrop(a, spot(over), {
      state: { ...draft, sections: order },
      byKeys: activatorEvent instanceof KeyboardEvent,
      leftBoard: (block) => !!point && !isOverBoard(point, block),
      miniAt: () => point ?? centerOf(active.rect.current.translated),
      miniBox: over?.rect ?? { left: 0, top: 0, width: 1, height: 1 },
    })
    if (!result) return
    if (result.say) say(result.say)
    const { own, order: items, focus } = result
    if (own) patchOwn(own.block, own.patch)
    if (items) update((d) => ({ ...d, order: { ...d.order, [items.section]: items.stored } }))
    if (result.sections) setOrder(result.sections)
    if (result.add) add(result.add.spot, result.add.before)
    if (focus) focusToken(focus.block, focus.row, focus.name)
  }

  const api: Api = {
    editing,
    draft,
    update,
    say,
    pool,
    maps,
    board,
    picked,
    pick,
    ...history,
    setText: (id, value, orig) =>
      update((d) => {
        const text = { ...d.text }
        if (value === undefined || value === orig) delete text[id]
        else text[id] = value
        return { ...d, text }
      }),
    toggleItem: (section, k) =>
      update((d) => {
        const cur = d.off[section] ?? []
        return {
          ...d,
          off: { ...d.off, [section]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k] },
        }
      }),
  }
  return { api, order, defs, said, moving, setMoving, add, onDragEnd, collision }
}
