import { useDraggable, useDroppable } from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS as Css } from '@dnd-kit/utilities'
import { ChevronDown, ChevronUp, Plus, Trash2, X } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useContext, useState } from 'react'
import {
  type BoardRow,
  type Pin,
  type Place,
  addToken,
  moveBy,
  placePin,
  SlotKind,
  removeToken,
} from '@/lib/report/report-store'
import { Tip } from '@/components/shared/hint'
import { cn } from '@/lib/utils'
import { Editable } from './own-blocks'
import { DIRS, EditorCtx, focusToken, type Entity, type Spot, tokenMove } from './dnd'

type MapDropProps = {
  block: string
  pins: Pin[]
  setPins: (p: Pin[]) => void
  editing: boolean
  children: ReactNode
}

export function MapDrop({ block, pins, setPins, editing, children }: MapDropProps) {
  const ed = useContext(EditorCtx)!
  const { setNodeRef, isOver } = useDroppable({
    id: `mini:${block}`,
    data: { type: 'mini', block, label: 'the map' } satisfies Spot,
    disabled: !editing,
  })
  const tap = editing && ed.picked
  return (
    <div
      ref={setNodeRef}
      className={cn('ed-mini mt-2', (isOver || tap) && 'ed-target')}
      onClick={(e) => {
        if (!tap || (e.target as Element).closest('.ed-pin')) return
        const r = e.currentTarget.getBoundingClientRect()
        setPins(
          placePin(pins, ed.picked, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height),
        )
        ed.say(`${ed.picked} placed on the map.`)
        ed.pick('')
      }}
    >
      {children}
      {pins.map((p, i) => (
        <PinIcon
          key={`${p.name}${i}`}
          block={block}
          pin={p}
          index={i}
          pins={pins}
          setPins={setPins}
          editing={editing}
        />
      ))}
    </div>
  )
}

type PinIconProps = {
  block: string
  pin: Pin
  index: number
  pins: Pin[]
  setPins: (p: Pin[]) => void
  editing: boolean
}

function PinIcon({ block, pin, index, pins, setPins, editing }: PinIconProps) {
  const ed = useContext(EditorCtx)!
  const d = useDraggable({
    id: `pin:${block}:${index}`,
    data: { type: 'pin', block, index, name: pin.name, label: pin.name } satisfies Spot,
    disabled: !editing,
  })
  const icon =
    [...ed.pool, ...(ed.board?.entity ?? [])].find((e) => e.name === pin.name)?.icon ?? pin.name
  const style = { left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }
  if (!editing)
    return (
      <span className="ed-pin" style={style}>
        {icon}
      </span>
    )
  const { onKeyDown: _skip, ...pointer } = d.listeners ?? {}
  return (
    <Tip tip="Drag it, or use the arrow keys; Delete removes it">
      <button
        type="button"
        ref={d.setNodeRef}
        className={cn('ed-pin', d.isDragging && 'ed-dragging')}
        style={style}
        aria-label={`${pin.name} on the map`}
        {...pointer}
        onKeyDown={(e) => {
          const step = DIRS[e.key]
          if (step) {
            setPins(placePin(pins, pin.name, pin.x + step[0] * 0.02, pin.y + step[1] * 0.02, index))
            ed.say(`${pin.name} moved on the map.`)
          } else if (e.key === 'Delete' || e.key === 'Backspace') {
            const box = e.currentTarget.parentElement
            setPins(pins.filter((_, i) => i !== index))
            ed.say(`${pin.name} removed from the map.`)
            requestAnimationFrame(() =>
              (
                box?.querySelector<HTMLElement>('.ed-pin') ??
                box?.parentElement?.querySelector<HTMLElement>('.no-print button')
              )?.focus(),
            )
          } else return
          e.preventDefault()
        }}
      >
        {icon}
      </button>
    </Tip>
  )
}

const reorderRows = (rows: BoardRow[], id: string, by: number) =>
  moveBy(
    rows.map((r) => r.id),
    id,
    by,
  ).map((x) => rows.find((r) => r.id === x)!)

type BoardProps = {
  id: string
  rows: BoardRow[]
  setRows: (rows: BoardRow[]) => void
  editing: boolean
}

export function Board({ id, rows, setRows, editing }: BoardProps) {
  const ed = useContext(EditorCtx)!
  const def = ed.board
  const choices = (r: BoardRow) =>
    r.kind === SlotKind.map ? (def?.map ?? []) : (def?.entity ?? ed.pool)
  const move = (from: Place, to: Place) => {
    const [next, msg] = tokenMove(rows, from, to)
    ed.say(msg)
    if (next === rows) return
    setRows(next)
    focusToken(id, to.row, rows.find((r) => r.id === from.row)!.items[from.index])
  }
  const near = (ri: number, by: number) => {
    for (let j = ri + by; j >= 0 && j < rows.length; j += by)
      if (rows[j].kind === rows[ri].kind) return rows[j]
    return undefined
  }
  const onKey = (e: KeyboardEvent, ri: number, i: number) => {
    const r = rows[ri]
    const from = { row: r.id, index: i }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const to = i + (e.key === 'ArrowLeft' ? -1 : 1)
      if (to >= 0 && to < r.items.length) move(from, { row: r.id, index: to })
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const t = near(ri, e.key === 'ArrowUp' ? -1 : 1)
      if (t) move(from, { row: t.id, index: Math.min(i, t.items.length) })
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      setRows(removeToken(rows, r.id, i))
      ed.say(`${r.items[i]} removed from ${r.label}.`)
      const near = r.items[i + 1] ?? r.items[i - 1]
      if (near) focusToken(id, r.id, near)
      else
        requestAnimationFrame(() =>
          document
            .querySelector<HTMLElement>(`input[list="${CSS.escape(`dl-${id}-${r.id}`)}"]`)
            ?.focus(),
        )
    } else return
    e.preventDefault()
  }
  const patchRow = (rid: string, p: Partial<BoardRow>) =>
    setRows(rows.map((r) => (r.id === rid ? { ...r, ...p } : r)))
  return (
    <div className="ed-board" data-board={id}>
      {editing && (
        <p className="ed-help no-print">
          Drag a {def?.noun ?? 'name'} to reorder it, move it to another row, or off the board to
          remove it. Keyboard: focus it, then left and right reorder, up and down change row, Delete
          removes; or Space picks it up, the arrows move it, Space drops it.
        </p>
      )}
      {rows.map((r, ri) => (
        <div key={r.id} className="ed-brow">
          <div className="ed-blabel">
            {editing ? (
              <Editable
                value={r.label}
                label="Row name"
                onCommit={(v) => v && patchRow(r.id, { label: v })}
              />
            ) : (
              <span>{r.label}</span>
            )}
            {editing && (
              <span className="ed-rowbtns no-print">
                <button
                  type="button"
                  className="ed-icon"
                  aria-label={`Move row ${r.label} up`}
                  disabled={ri === 0}
                  onClick={() => setRows(reorderRows(rows, r.id, -1))}
                >
                  <ChevronUp className="size-3.5" aria-hidden />
                </button>
                <button
                  type="button"
                  className="ed-icon"
                  aria-label={`Move row ${r.label} down`}
                  disabled={ri === rows.length - 1}
                  onClick={() => setRows(reorderRows(rows, r.id, 1))}
                >
                  <ChevronDown className="size-3.5" aria-hidden />
                </button>
                <button
                  type="button"
                  className="ed-icon"
                  aria-label={`Remove row ${r.label}`}
                  onClick={() => setRows(rows.filter((x) => x.id !== r.id))}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </span>
            )}
          </div>
          <TokenRow
            block={id}
            r={r}
            editing={editing}
            icon={(name) => choices(r).find((e) => e.name === name)?.icon}
            onKey={(e, i) => onKey(e, ri, i)}
            onRemove={(i) => setRows(removeToken(rows, r.id, i))}
          />
          {editing && r.items.length < r.max && (
            <AddToken
              listId={`dl-${id}-${r.id}`}
              label={r.label}
              options={choices(r).filter((e) => !r.items.includes(e.name))}
              onAdd={(n) => setRows(addToken(rows, r.id, n))}
            />
          )}
        </div>
      ))}
      {editing && (
        <button
          type="button"
          className="ed-btn no-print"
          onClick={() =>
            setRows([
              ...rows,
              {
                id: `row-${crypto.randomUUID().slice(0, 6)}`,
                label: 'New row',
                kind: SlotKind.entity,
                max: 5,
                items: [],
              },
            ])
          }
        >
          <Plus className="size-3.5" aria-hidden /> Row of {def?.noun ?? 'name'}s
        </button>
      )}
    </div>
  )
}

type TokenRowProps = {
  block: string
  r: BoardRow
  editing: boolean
  icon: (name: string) => ReactNode
  onKey: (e: KeyboardEvent, i: number) => void
  onRemove: (i: number) => void
}

function TokenRow({ block, r, editing, icon, onKey, onRemove }: TokenRowProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `row:${block}:${r.id}`,
    data: { type: 'row', block, row: r.id, label: r.label, kind: r.kind } satisfies Spot,
    disabled: !editing,
  })
  return (
    <SortableContext
      items={r.items.map((n) => `tok:${block}:${r.id}:${n}`)}
      strategy={rectSortingStrategy}
    >
      <ol
        ref={setNodeRef}
        className={cn('ed-tokens', isOver && 'ed-target')}
        aria-label={r.label}
        data-kind={r.kind}
      >
        {r.items.map((name, i) => (
          <Token
            key={name}
            block={block}
            r={r}
            index={i}
            name={name}
            editing={editing}
            icon={icon(name)}
            onKey={(e) => onKey(e, i)}
            onRemove={() => onRemove(i)}
          />
        ))}
        {Array.from({ length: Math.max(0, r.max - r.items.length) }, (_, i) => (
          <li
            key={`slot${i}`}
            className={cn('ed-slot', r.kind === SlotKind.map && 'ed-token-map')}
            aria-hidden
          />
        ))}
      </ol>
    </SortableContext>
  )
}

type TokenProps = {
  block: string
  r: BoardRow
  index: number
  name: string
  editing: boolean
  icon: ReactNode
  onKey: (e: KeyboardEvent) => void
  onRemove: () => void
}

function Token({ block, r, index, name, editing, icon, onKey, onRemove }: TokenProps) {
  const s = useSortable({
    id: `tok:${block}:${r.id}:${name}`,
    data: {
      type: 'token',
      block,
      row: r.id,
      label: r.label,
      index,
      name,
      kind: r.kind,
    } satisfies Spot,
    disabled: !editing,
  })
  const { role: _role, ...attributes } = s.attributes
  const badge = r.badges?.[name]
  return (
    <li
      ref={s.setNodeRef}
      style={
        editing
          ? { transform: Css.Translate.toString(s.transform), transition: s.transition }
          : undefined
      }
      className={cn(
        'ed-token',
        r.kind === SlotKind.map && 'ed-token-map',
        s.isDragging && 'ed-dragging',
      )}
      data-token={`${block}:${r.id}:${name}`}
      {...(editing && { ...attributes, ...s.listeners })}
      tabIndex={editing ? 0 : undefined}
      aria-label={editing ? `${name}, ${r.label} ${index + 1} of ${r.items.length}` : undefined}
      onKeyDown={
        editing
          ? (e) => {
              s.listeners?.onKeyDown?.(e)
              if (!s.active && !e.defaultPrevented) onKey(e)
            }
          : undefined
      }
    >
      {icon}
      <span className="ed-tname">{name}</span>
      {badge && (
        <Tip tip={`${badge}: the count on the tile it was copied from`}>
          <span className="ed-badge">{badge}</span>
        </Tip>
      )}
      {editing && (
        <button
          type="button"
          tabIndex={-1}
          className="ed-icon ed-tx no-print"
          aria-label={`Remove ${name}`}
          onClick={onRemove}
        >
          <X className="size-3" aria-hidden />
        </button>
      )}
    </li>
  )
}

type AddTokenProps = {
  listId: string
  label: string
  options: Entity[]
  onAdd: (name: string) => void
}

function AddToken({ listId, label, options, onAdd }: AddTokenProps) {
  const [q, setQ] = useState('')
  const pick = (v: string, first: boolean | null) => {
    const t = v.trim().toLowerCase()
    const hit =
      first === null
        ? undefined
        : (options.find((e) => e.name.toLowerCase() === t) ??
          (first && t ? options.find((e) => e.name.toLowerCase().startsWith(t)) : undefined))
    if (hit) {
      onAdd(hit.name)
      setQ('')
    } else setQ(v)
  }
  return (
    <span className="ed-add no-print">
      <input
        className="ed-field"
        list={listId}
        value={q}
        placeholder="Add…"
        aria-label={`Add to ${label}`}
        onChange={(e) =>
          pick(
            e.target.value,
            ((e.nativeEvent as InputEvent).inputType ?? 'insertReplacementText') ===
              'insertReplacementText'
              ? false
              : null,
          )
        }
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            pick(q, true)
          }
        }}
      />
      <datalist id={listId}>
        {options.map((e) => (
          <option key={e.name} value={e.name} />
        ))}
      </datalist>
    </span>
  )
}
