import { useDroppable } from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS as Css } from '@dnd-kit/utilities'
import { ChevronDown, ChevronUp, Plus, Trash2, X } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useContext, useState } from 'react'
import {
  type BoardRow,
  type Place,
  addToken,
  moveBy,
  SlotKind,
  removeToken,
} from '@/lib/report/report-store'
import { GoLink } from '@/components/shared/layout/go'
import { Tip } from '@/components/shared/tips/hint'
import type { Go } from '@/lib/nav/go'
import { cn } from '@/lib/utils'
import { Editable } from './own-blocks'
import { EditorCtx, focusToken, type Entity, type Spot, tokenMove } from './dnd'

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
          Drag {def?.noun ?? 'name'}s to reorder them, move them to another row, or off the board to
          remove them. Keyboard: focus one, then left and right reorder, up and down change row,
          Delete removes; or Space picks it up, the arrows move it, Space drops it.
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
            of={(name) => choices(r).find((e) => e.name === name)}
            onKey={(e, i) => onKey(e, ri, i)}
            onRemove={(i) => setRows(removeToken(rows, r.id, i))}
          />
          {editing && r.items.length < r.max && (
            <AddToken
              listId={`dl-${id}-${r.id}`}
              label={r.label}
              options={choices(r).filter((e) => !r.items.includes(e.name))}
              onAdd={(n) => setRows(addToken(rows, { row: r.id, name: n }))}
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
  of: (name: string) => Entity | undefined
  onKey: (e: KeyboardEvent, i: number) => void
  onRemove: (i: number) => void
}

function TokenRow({ block, r, editing, of, onKey, onRemove }: TokenRowProps) {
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
            icon={of(name)?.icon}
            go={editing ? undefined : of(name)?.go}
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
  go?: Go
  onKey: (e: KeyboardEvent) => void
  onRemove: () => void
}

function Token({ block, r, index, name, editing, icon, go, onKey, onRemove }: TokenProps) {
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
              if (e.target !== e.currentTarget) return
              s.listeners?.onKeyDown?.(e)
              if (!s.active && !e.defaultPrevented) onKey(e)
            }
          : undefined
      }
    >
      {icon}
      <span className="ed-tname">
        <GoLink go={go}>{name}</GoLink>
      </span>
      {badge && (
        <Tip tip={`${badge} on the copied tile`}>
          <span
            tabIndex={0}
            className="ed-badge rounded-xs focus-visible:outline-2 focus-visible:outline-ring"
          >
            {badge}
          </span>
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
