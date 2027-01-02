import { useDraggable } from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS as Css } from '@dnd-kit/utilities'
import { GripVertical, Plus, RotateCcw, X } from 'lucide-react'
import {
  Children,
  type ElementType,
  type ReactElement,
  type ReactNode,
  isValidElement,
  useContext,
  useId,
} from 'react'
import { ordered, reorderIn } from '@/lib/report/report-store'
import type { Share } from '@/api/generated'
import { fraction, live, xOfN } from '@/lib/stats/shapes'
import { GoLink } from '@/components/shared/layout/go'
import { Tip } from '@/components/shared/tips/hint'
import { Glyph } from '@/components/shared/pictures/glyph'
import { SHEET_MARKS } from '@/lib/game/glyphs'
import type { Tone } from '@/lib/game/tones'
import type { Go } from '@/lib/nav/go'
import { cn } from '@/lib/utils'
import { EditorCtx, ListCtx, SectionCtx, type Api, type Kind, type Spot } from './dnd'
import { Editable } from './own-blocks'

function useKept() {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  return { editing: !!ed?.editing, off: (k: string) => !!ed?.draft.off[sec]?.includes(k) }
}

type EdProps = {
  k: string
  text: string
  blank?: string
  as?: ElementType
  go?: Go
  className?: string
}

export function Ed({ k, text, blank, as = 'span', go, className }: EdProps) {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  const id = `${sec}/${k}`
  const value = ed?.draft.text[id] ?? text
  const Tag = as
  if (!ed?.editing)
    return (
      <Tag className={className}>
        <GoLink go={go}>{value}</GoLink>
      </Tag>
    )
  const edited = id in ed.draft.text
  return (
    <>
      <Editable
        as={Tag}
        value={value}
        className={cn(className, edited && 'ed-edited')}
        label={`Edit text: ${(text || blank || '').slice(0, 40)}`}
        placeholder={blank}
        multiline={!!blank}
        onCommit={(v) => ed.setText(id, v, text)}
      />
      {edited && !blank && (
        <Tip tip={{ title: 'Back to the data', foot: [text] }}>
          <button type="button" className="ed-reset no-print" onClick={() => ed.setText(id)}>
            <RotateCcw className="size-3" aria-hidden /> reset to data
          </button>
        </Tip>
      )}
    </>
  )
}

type SheetTitleProps = { text: string }

export function SheetTitle({ text }: SheetTitleProps) {
  const mark = SHEET_MARKS[useContext(SectionCtx)]
  return (
    <div className="rp-h2">
      {mark && <Glyph name={mark} className="rp-glyph" />}
      <Ed k="title" text={text} as="h2" />
    </div>
  )
}

type PickBoxProps = { k: string }

function PickBox({ k }: PickBoxProps) {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  if (!ed?.editing) return null
  const off = !!ed.draft.off[sec]?.includes(k)
  return (
    <button
      type="button"
      className="ed-pick no-print"
      aria-pressed={off}
      aria-label={off ? 'Put this item back' : 'Take this item off'}
      onClick={() => ed.toggleItem(sec, k)}
    >
      {off ? <Plus className="size-3" aria-hidden /> : <X className="size-3" aria-hidden />}
    </button>
  )
}

const rateBadge = (r?: Share, unit?: string) =>
  live(r) ? (unit ? xOfN(r, unit) : fraction(r)) : undefined

type KeptTileProps = {
  k: string
  label: string
  drag?: { name: string; kind?: Kind }
  rate?: Share
  unit?: string
  tone?: Tone
  className?: string
  children: ReactNode
}

export function KeptTile({ k, label, drag, rate, unit, tone, className, children }: KeptTileProps) {
  const { editing, off } = useKept()
  const ed = useContext(EditorCtx)
  const list = useContext(ListCtx)
  const section = useContext(SectionCtx)
  const s = useSortable({
    id: `tile:${list?.id}:${k}`,
    data: {
      type: 'copy',
      label,
      name: drag?.name,
      kind: drag && (drag.kind ?? 'entity'),
      badge: rateBadge(rate, unit),
      list: list?.id,
      keys: list?.keys,
      section,
      key: k,
    } satisfies Spot,
    disabled: !editing || !list,
  })
  const isOff = off(k)
  if (isOff && !editing) return null
  if (!editing)
    return (
      <li data-tone={tone} className={className}>
        {children}
      </li>
    )
  return (
    <li
      ref={s.setNodeRef}
      data-tone={tone}
      style={{ transform: Css.Translate.toString(s.transform), transition: s.transition }}
      className={cn(
        className,
        'ed-item ed-corner',
        isOff && 'ed-off',
        s.isDragging && 'ed-dragging',
      )}
    >
      <Tip tip={{ title: 'Drag to move or copy', foot: ['Press to move one place earlier'] }}>
        <button
          type="button"
          ref={s.setActivatorNodeRef}
          className="ed-grab no-print"
          aria-label={`Drag ${label}`}
          data-name={drag?.name}
          data-kind={drag && (drag.kind ?? 'entity')}
          {...s.attributes}
          {...s.listeners}
          onClick={() => ed && list && earlier(ed, { section, keys: list.keys, k, label })}
        >
          <GripVertical className="size-3.5" aria-hidden />
        </button>
      </Tip>
      <PickBox k={k} />
      {children}
    </li>
  )
}

type Moved = { section: string; keys: string[]; k: string; label: string }

function earlier(ed: Api, { section, keys, k, label }: Moved) {
  const now = ordered(keys, ed.draft.order?.[section])
  const i = now.indexOf(k)
  if (now.length < 2) return
  const target = now[i === 0 ? now.length - 1 : i - 1]
  const stored = reorderIn(ed.draft.order?.[section], keys, k, target)
  ed.update((d) => ({ ...d, order: { ...d.order, [section]: stored } }))
  const next = ordered(keys, stored)
  ed.say(`${label}: place ${next.indexOf(k) + 1} of ${next.length}.`)
}

type TileListProps = { children: ReactNode }

export function TileList({ children }: TileListProps) {
  const ed = useContext(EditorCtx)
  const section = useContext(SectionCtx)
  const id = useId()
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<{ k?: string }>[]
  const keys = items.map((c) => c.props.k)
  if (keys.some((k) => k === undefined) || new Set(keys).size !== keys.length) return children
  const sorted = ordered(keys as string[], ed?.draft.order?.[section])
  const byKey = new Map(items.map((c) => [c.props.k, c]))
  return (
    <ListCtx.Provider value={{ id, keys: keys as string[] }}>
      <SortableContext items={sorted.map((k) => `tile:${id}:${k}`)} strategy={rectSortingStrategy}>
        {sorted.map((k) => byKey.get(k))}
      </SortableContext>
    </ListCtx.Provider>
  )
}

type DragChipProps = {
  name: string
  kind?: Kind
  children: ReactNode
}

export function DragChip({ name, kind = 'entity', children }: DragChipProps) {
  const ed = useContext(EditorCtx)
  const d = useDraggable({
    id: `chip:${useId()}`,
    data: { type: 'copy', label: name, name, kind } satisfies Spot,
    disabled: !ed?.editing,
  })
  if (!ed?.editing) return children
  return (
    <button
      type="button"
      ref={d.setNodeRef}
      className="ed-chip"
      aria-label={`Drag ${name}`}
      data-name={name}
      data-kind={kind}
      {...d.attributes}
      {...d.listeners}
    >
      {children}
    </button>
  )
}
