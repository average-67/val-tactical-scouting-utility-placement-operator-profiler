import { ChevronDown, ChevronUp, GripVertical, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { type ElementType, type ReactNode, createContext, useContext, useLayoutEffect, useRef, useState } from 'react'
import { type BoardRow, type Draft, type Group, type OwnBlock, type Place, type Template, addToken, draftKey as makeDraftKey, emptyDraft, insertAfter, loadDraft, loadTemplates, moveAcross, moveBy, moveOnto, moveToken, reconcile, removeToken, saveDraft, saveTemplates, useEditMode } from '@/lib/report-store'
import { cn } from '@/lib/utils'

export { draftKey } from '@/lib/report-store'

/** Same file in both apps: the report editor. Routes list their sections; the editor hides, orders, edits and adds around them. */

export type SectionDef = { id: string; title: string; group: Group; render: () => ReactNode }
export type Entity = { name: string; icon: ReactNode }
export type MapChoice = { id: string; label: string; node: ReactNode }
/** The game's planning board: its starting rows and what the coach can search, champions or agents (`entity`) and maps. */
export type BoardDef = { title: string; rows: BoardRow[]; entity: Entity[]; map?: Entity[]; noun: string }

type Api = {
  editing: boolean
  draft: Draft
  update: (fn: (d: Draft) => Draft) => void
  setText: (id: string, value?: string, orig?: string) => void
  toggleItem: (section: string, key: string) => void
  pool: Entity[]
  maps?: MapChoice[]
  board?: BoardDef
}

const EditorCtx = createContext<Api | null>(null)
const SectionCtx = createContext('cover')
const OrderCtx = createContext<{ order: (g: Group) => string[]; defs: Record<string, SectionDef> }>({ order: () => [], defs: {} })

/** The Edit button for the page head; the state is shared through the store because the head sits outside the report. */
export function EditToggle() {
  const editing = useEditMode((s) => s.editing)
  const set = useEditMode((s) => s.set)
  return (
    <button type="button" aria-pressed={editing} onClick={() => set(!editing)} className={cn('inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1 text-label focus-visible:outline-2 focus-visible:outline-ring', editing ? 'bg-secondary font-medium text-foreground' : 'text-foreground row-live')}>
      <Pencil className="size-3.5" aria-hidden />
      {editing ? 'Done editing' : 'Edit report'}
    </button>
  )
}

/** For lists that must know which items are switched off (for example to number the rest). */
export function useKept() {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  return { editing: !!ed?.editing, off: (k: string) => !!ed?.draft.off[sec]?.includes(k) }
}

function Editable({ as: Tag = 'span', value, onCommit, className, multiline, label, placeholder }: { as?: ElementType; value: string; onCommit: (v: string) => void; className?: string; multiline?: boolean; label: string; placeholder?: string }) {
  const ref = useRef<HTMLElement>(null)
  // The text lives in the DOM while typing; React only sets it when the stored value changes.
  useLayoutEffect(() => {
    const el = ref.current
    if (el && el.textContent !== value) el.textContent = value
  }, [value])
  return (
    <Tag
      ref={ref}
      role="textbox"
      aria-label={label}
      aria-multiline={multiline || undefined}
      data-ph={placeholder}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      className={cn(className, 'ed-text')}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        const t = (e.currentTarget.textContent ?? '').trim()
        if ((t || placeholder) && t !== value) onCommit(t)
        else e.currentTarget.textContent = value
      }}
      onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
        if (e.key === 'Escape' || (e.key === 'Enter' && !multiline)) {
          e.preventDefault()
          if (e.key === 'Escape') e.currentTarget.textContent = value
          e.currentTarget.blur()
        }
      }}
    />
  )
}

/** A generated sentence or heading. On screen in edit mode it is editable; the data text is the fallback and can be restored. */
export function Ed({ k, text, as = 'span', className }: { k: string; text: string; as?: ElementType; className?: string }) {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  const id = `${sec}/${k}`
  const value = ed?.draft.text[id] ?? text
  const Tag = as
  if (!ed?.editing) return <Tag className={className}>{value}</Tag>
  const edited = id in ed.draft.text
  return (
    <>
      <Editable as={Tag} value={value} className={cn(className, edited && 'ed-edited')} label={`Edit text: ${text.slice(0, 40)}`} onCommit={(v) => ed.setText(id, v, text)} />
      {edited && (
        <button type="button" className="ed-reset no-print" onClick={() => ed.setText(id)} title={`Data text: ${text}`}>
          <RotateCcw className="size-3" aria-hidden /> reset to data
        </button>
      )}
    </>
  )
}

/** The keep checkbox of one item; rows of a table place it by hand in their first cell. */
export function PickBox({ k }: { k: string }) {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  if (!ed?.editing) return null
  return (
    <label className="ed-pick no-print">
      <input type="checkbox" checked={!ed.draft.off[sec]?.includes(k)} onChange={() => ed.toggleItem(sec, k)} aria-label="Keep this item in the report" />
    </label>
  )
}

/** One item of a list: gone from the report when switched off, dimmed with a checkbox while editing. */
export function Kept({ k, as: Tag = 'li', box = true, corner, className, children }: { k: string; as?: 'li' | 'tr' | 'div'; box?: boolean; corner?: boolean; className?: string; children: ReactNode }) {
  const { editing, off } = useKept()
  const isOff = off(k)
  if (isOff && !editing) return null
  if (!editing) return <Tag className={className}>{children}</Tag>
  return (
    <Tag className={cn(className, 'ed-item', corner && 'ed-corner', isOff && 'ed-off')}>
      {box && <PickBox k={k} />}
      {children}
    </Tag>
  )
}

/** The sections of one group, in the coach's order; goes inside the cover and after it. */
export function Sections({ group }: { group: Group }) {
  const ed = useContext(EditorCtx)
  const { order, defs } = useContext(OrderCtx)
  if (!ed) return null
  return order(group).map((id) => {
    const hidden = ed.draft.hidden.includes(id)
    if (hidden && !ed.editing) return null
    const own = ed.draft.own[id]
    return (
      <SectionCtx.Provider key={id} value={id}>
        <div className={cn('ed-sec', ed.editing && 'ed-on', hidden && 'ed-off')}>{own ? <OwnView id={id} b={own} /> : defs[id]?.render()}</div>
      </SectionCtx.Provider>
    )
  })
}

function OwnView({ id, b }: { id: string; b: OwnBlock }) {
  const ed = useContext(EditorCtx)!
  const patch = (p: Partial<OwnBlock>) => ed.update((d) => ({ ...d, own: { ...d.own, [id]: { ...d.own[id], ...p } } }))
  const { editing } = ed
  const map = ed.maps?.find((m) => m.id === b.map)
  return (
    <div className="rp-block">
      {editing ? <Editable as="h2" className="rp-h2" value={b.title} label="Block heading" onCommit={(v) => patch({ title: v })} /> : <h2 className="rp-h2">{b.title}</h2>}
      {b.kind === 'note' &&
        (editing ? (
          <Editable as="p" multiline className="ed-note" value={b.text} label="Note text" placeholder="Write a note for the desk" onCommit={(v) => patch({ text: v })} />
        ) : (
          b.text && <p className="ed-note">{b.text}</p>
        ))}
      {b.kind === 'list' && (
        <>
          <ul className="ed-ents">
            {b.items.map((name) => (
              <li key={name}>
                {ed.pool.find((e) => e.name === name)?.icon}
                <span>{name}</span>
                {editing && (
                  <button type="button" className="ed-icon no-print" aria-label={`Remove ${name}`} onClick={() => patch({ items: b.items.filter((x) => x !== name) })}>
                    <X className="size-3.5" aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {editing && (
            <select className="ed-field no-print mt-2" aria-label="Add from this page" value="" onChange={(e) => e.target.value && patch({ items: [...b.items, e.target.value] })}>
              <option value="">Add from this page…</option>
              {ed.pool.filter((e) => !b.items.includes(e.name)).map((e) => (
                <option key={e.name}>{e.name}</option>
              ))}
            </select>
          )}
        </>
      )}
      {b.kind === 'check' && <Checklist b={b} patch={patch} editing={editing} />}
      {b.kind === 'board' && <Board id={id} rows={b.rows ?? []} setRows={(rows) => patch({ rows })} editing={editing} />}
      {b.kind === 'map' && (
        <>
          {map ? <div className="mt-2">{map.node}</div> : !editing && null}
          {editing && (
            <select className="ed-field no-print mt-2" aria-label="Map" value={b.map} onChange={(e) => patch({ map: e.target.value })}>
              <option value="">Choose a map…</option>
              {ed.maps?.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          )}
        </>
      )}
    </div>
  )
}

/** Items to tick at the desk; the boxes print empty or ticked as left on screen. */
function Checklist({ b, patch, editing }: { b: OwnBlock; patch: (p: Partial<OwnBlock>) => void; editing: boolean }) {
  const [next, setNext] = useState('')
  const checked = b.checked ?? []
  const add = () => {
    const t = next.trim()
    if (t && !b.items.includes(t)) patch({ items: [...b.items, t] })
    setNext('')
  }
  return (
    <>
      <ul className="ed-check">
        {b.items.map((t, i) => (
          <li key={t}>
            <input type="checkbox" checked={checked.includes(t)} aria-label={`Done: ${t}`} onChange={() => patch({ checked: checked.includes(t) ? checked.filter((x) => x !== t) : [...checked, t] })} />
            {editing ? (
              <Editable
                value={t}
                label="Checklist item"
                onCommit={(v) => {
                  if (v && !b.items.includes(v)) patch({ items: b.items.map((x, j) => (j === i ? v : x)), checked: checked.map((x) => (x === t ? v : x)) })
                }}
              />
            ) : (
              <span>{t}</span>
            )}
            {editing && (
              <button type="button" className="ed-icon no-print" aria-label={`Remove ${t}`} onClick={() => patch({ items: b.items.filter((x) => x !== t), checked: checked.filter((x) => x !== t) })}>
                <X className="size-3.5" aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <form
          className="ed-line no-print mt-2"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <input className="ed-field min-w-0 flex-1" value={next} onChange={(e) => setNext(e.target.value)} placeholder="Add an item, e.g. confirm side choice" aria-label="New checklist item" />
          <button type="submit" className="ed-btn">
            Add
          </button>
        </form>
      )}
    </>
  )
}

const reorderRows = (rows: BoardRow[], id: string, by: number) => moveBy(rows.map((r) => r.id), id, by).map((x) => rows.find((r) => r.id === x)!)

/** The planning board: rows of champions, agents or maps the coach fills, orders and moves between rows. */
function Board({ id, rows, setRows, editing }: { id: string; rows: BoardRow[]; setRows: (rows: BoardRow[]) => void; editing: boolean }) {
  const ed = useContext(EditorCtx)!
  const def = ed.board
  const [drag, setDrag] = useState<Place | null>(null)
  const [said, say] = useState('')
  const choices = (r: BoardRow) => (r.kind === 'map' ? (def?.map ?? []) : (def?.entity ?? ed.pool))
  const icon = (r: BoardRow, name: string) => choices(r).find((e) => e.name === name)?.icon
  const focus = (row: string, name: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-token="${CSS.escape(`${id}:${row}:${name}`)}"]`)?.focus())
  const move = (from: Place, to: Place, focusAfter = false) => {
    const next = moveToken(rows, from, to)
    if (next === rows) return say('Cannot move there: the row is full, holds it already or takes another kind.')
    const name = rows.find((r) => r.id === from.row)!.items[from.index]
    const target = next.find((r) => r.id === to.row)!
    setRows(next)
    say(`${name}: ${target.label}, ${target.items.indexOf(name) + 1} of ${target.items.length}.`)
    if (focusAfter) focus(to.row, name)
  }
  const near = (ri: number, by: number) => {
    for (let j = ri + by; j >= 0 && j < rows.length; j += by) if (rows[j].kind === rows[ri].kind) return rows[j]
    return undefined
  }
  const onKey = (e: React.KeyboardEvent, ri: number, i: number) => {
    const r = rows[ri]
    const from = { row: r.id, index: i }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const to = i + (e.key === 'ArrowLeft' ? -1 : 1)
      if (to >= 0 && to < r.items.length) move(from, { row: r.id, index: to }, true)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const t = near(ri, e.key === 'ArrowUp' ? -1 : 1)
      if (t) move(from, { row: t.id, index: Math.min(i, t.items.length) }, true)
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      setRows(removeToken(rows, r.id, i))
      say(`${r.items[i]} removed from ${r.label}.`)
    } else return
    e.preventDefault()
  }
  const drop = (e: React.DragEvent, to: Place) => {
    e.preventDefault()
    e.stopPropagation()
    if (drag) move(drag, to)
    setDrag(null)
  }
  const patchRow = (rid: string, p: Partial<BoardRow>) => setRows(rows.map((r) => (r.id === rid ? { ...r, ...p } : r)))
  return (
    <div className="ed-board">
      {editing && <p className="ed-help no-print">Drag a {def?.noun ?? 'name'} to reorder it or move it to another row. Keyboard: focus it, left and right reorder, up and down change row, Delete removes.</p>}
      {rows.map((r, ri) => (
        <div key={r.id} className="ed-brow" onDragOver={(e) => drag && e.preventDefault()} onDrop={(e) => drop(e, { row: r.id, index: r.items.length })}>
          <div className="ed-blabel">
            {editing ? <Editable value={r.label} label="Row name" onCommit={(v) => v && patchRow(r.id, { label: v })} /> : <span>{r.label}</span>}
            {editing && (
              <span className="ed-rowbtns no-print">
                <button type="button" className="ed-icon" aria-label={`Move row ${r.label} up`} disabled={ri === 0} onClick={() => setRows(reorderRows(rows, r.id, -1))}>
                  <ChevronUp className="size-3.5" aria-hidden />
                </button>
                <button type="button" className="ed-icon" aria-label={`Move row ${r.label} down`} disabled={ri === rows.length - 1} onClick={() => setRows(reorderRows(rows, r.id, 1))}>
                  <ChevronDown className="size-3.5" aria-hidden />
                </button>
                <button type="button" className="ed-icon" aria-label={`Remove row ${r.label}`} onClick={() => setRows(rows.filter((x) => x.id !== r.id))}>
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </span>
            )}
          </div>
          <ol className="ed-tokens" aria-label={r.label}>
            {r.items.map((name, i) => (
              <li
                key={name}
                className={cn('ed-token', r.kind === 'map' && 'ed-token-map', drag?.row === r.id && drag.index === i && 'ed-dragging')}
                data-token={`${id}:${r.id}:${name}`}
                draggable={editing}
                tabIndex={editing ? 0 : undefined}
                aria-label={editing ? `${name}, ${r.label} ${i + 1} of ${r.items.length}` : undefined}
                onKeyDown={editing ? (e) => onKey(e, ri, i) : undefined}
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move'
                  setDrag({ row: r.id, index: i })
                }}
                onDragOver={(e) => drag && e.preventDefault()}
                onDrop={(e) => drop(e, { row: r.id, index: i })}
                onDragEnd={() => setDrag(null)}
              >
                {icon(r, name)}
                <span className="ed-tname">{name}</span>
                {editing && (
                  <button type="button" tabIndex={-1} className="ed-icon ed-tx no-print" aria-label={`Remove ${name}`} onClick={() => setRows(removeToken(rows, r.id, i))}>
                    <X className="size-3" aria-hidden />
                  </button>
                )}
              </li>
            ))}
            {Array.from({ length: Math.max(0, r.max - r.items.length) }, (_, i) => (
              <li key={`slot${i}`} className={cn('ed-slot', r.kind === 'map' && 'ed-token-map')} aria-hidden />
            ))}
          </ol>
          {editing && r.items.length < r.max && <AddToken listId={`dl-${id}-${r.id}`} label={r.label} options={choices(r).filter((e) => !r.items.includes(e.name))} onAdd={(n) => setRows(addToken(rows, r.id, n))} />}
        </div>
      ))}
      {editing && (
        <button type="button" className="ed-btn no-print" onClick={() => setRows([...rows, { id: `row-${crypto.randomUUID().slice(0, 6)}`, label: 'New row', kind: 'entity', max: 5, items: [] }])}>
          <Plus className="size-3.5" aria-hidden /> Row of {def?.noun ?? 'name'}s
        </button>
      )}
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
    </div>
  )
}

/** Search box over the game's list: a full name adds it, Enter takes the first name that starts with the text. */
function AddToken({ listId, label, options, onAdd }: { listId: string; label: string; options: Entity[]; onAdd: (name: string) => void }) {
  const [q, setQ] = useState('')
  // first: Enter, takes the first name starting with the text; false: a choice from the list, exact name only; null: typing
  const pick = (v: string, first: boolean | null) => {
    const t = v.trim().toLowerCase()
    const hit = first === null ? undefined : (options.find((e) => e.name.toLowerCase() === t) ?? (first && t ? options.find((e) => e.name.toLowerCase().startsWith(t)) : undefined))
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
        // typing never adds ("Vi" is on the way to "Viego"); choosing from the list does
        onChange={(e) => pick(e.target.value, ((e.nativeEvent as InputEvent).inputType ?? 'insertReplacementText') === 'insertReplacementText' ? false : null)}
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

type Props = { game: string; team: string; opponent: string; window?: string; sections: SectionDef[]; pool?: Entity[]; poolLabel?: string; maps?: MapChoice[]; board?: BoardDef; children: ReactNode }

/** Wraps the Paper: the draft store, the outline panel while editing, and the section list the routes render with `Sections`. */
export function ReportEditor(props: Props) {
  const key = makeDraftKey(props.game, props.team, props.opponent, props.window)
  return <Inner key={key} storeKey={key} {...props} />
}

function Inner({ storeKey, game, sections, pool = [], poolLabel = 'items', maps, board, children }: Props & { storeKey: string }) {
  const editing = useEditMode((s) => s.editing)
  const [draft, setDraft] = useState(() => loadDraft(storeKey))
  const latest = useRef(draft)
  // leave edit mode when the report goes away, so the next page starts as a plain report
  useLayoutEffect(() => () => useEditMode.getState().set(false), [])

  const update = (fn: (d: Draft) => Draft) => {
    latest.current = fn(latest.current)
    setDraft(latest.current)
    saveDraft(storeKey, latest.current)
  }
  const defs = Object.fromEntries(sections.map((s) => [s.id, s]))
  const order = (g: Group) =>
    reconcile(
      draft[g],
      sections.filter((s) => s.group === g).map((s) => s.id),
      draft.own,
    )
  const api: Api = {
    editing,
    draft,
    update,
    pool,
    maps,
    board,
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
        return { ...d, off: { ...d.off, [section]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k] } }
      }),
  }
  return (
    <EditorCtx.Provider value={api}>
      <OrderCtx.Provider value={{ order, defs }}>
        <div className="ed-layout" data-editing={editing || undefined}>
          {editing && <Panel game={game} sections={sections} poolLabel={poolLabel} hasMaps={!!maps?.length} board={board} />}
          {children}
        </div>
      </OrderCtx.Provider>
    </EditorCtx.Provider>
  )
}

const KIND: Record<OwnBlock['kind'], string> = { note: 'Note', list: 'List', map: 'Map', check: 'Checklist', board: 'Board' }

function Panel({ game, sections, poolLabel, hasMaps, board }: { game: string; sections: SectionDef[]; poolLabel: string; hasMaps: boolean; board?: BoardDef }) {
  const ed = useContext(EditorCtx)!
  const { order } = useContext(OrderCtx)
  const { draft, update } = ed
  const [drag, setDrag] = useState<{ id: string; group: Group } | null>(null)
  const [over, setOver] = useState('')
  const [after, setAfter] = useState('')
  const [templates, setTemplates] = useState(() => loadTemplates(game))
  const [name, setName] = useState('')
  const titleOf = (id: string) => sections.find((s) => s.id === id)?.title ?? draft.own[id]?.title ?? id
  const all = [...order('cover'), ...order('later')]

  const reset = (id: string) =>
    update((d) => {
      const off = { ...d.off }
      delete off[id]
      return { ...d, hidden: d.hidden.filter((x) => x !== id), off, text: Object.fromEntries(Object.entries(d.text).filter(([k]) => !k.startsWith(`${id}/`))) }
    })
  const toggle = (id: string) => update((d) => ({ ...d, hidden: d.hidden.includes(id) ? d.hidden.filter((x) => x !== id) : [...d.hidden, id] }))
  const add = (kind: OwnBlock['kind']) => {
    const id = `own-${crypto.randomUUID().slice(0, 8)}`
    const group: Group = after && order('cover').includes(after) ? 'cover' : 'later'
    const title = { note: 'Notes', list: `Our ${poolLabel}`, map: 'Map', check: 'Checklist', board: board?.title ?? 'Plan' }[kind]
    const rows = kind === 'board' ? board?.rows.map((r) => ({ ...r, items: [...r.items] })) : undefined
    update((d) => ({ ...d, [group]: insertAfter(order(group), after || undefined, id), own: { ...d.own, [id]: { kind, title, text: '', items: [], map: '', ...(rows && { rows }) } } }))
    setAfter(id)
  }
  const remove = (id: string) =>
    update((d) => {
      const own = { ...d.own }
      delete own[id]
      return { ...d, own, cover: d.cover.filter((x) => x !== id), later: d.later.filter((x) => x !== id) }
    })
  const keepTemplates = (next: Template[]) => {
    setTemplates(next)
    saveTemplates(game, next)
  }
  const save = () => {
    const n = name.trim() || `Template ${templates.length + 1}`
    const layout = { cover: order('cover'), later: order('later'), hidden: draft.hidden, off: draft.off, own: draft.own }
    keepTemplates([...templates.filter((t) => t.name !== n), { name: n, layout }])
    setName('')
  }

  const rows = (g: Group, heading: string) => (
    <section aria-label={heading}>
      <h3 className="ed-h">{heading}</h3>
      <ul>
        {order(g).map((id, i, list) => {
          const own = draft.own[id]
          // own blocks may cross between the cover and the later pages; data sections stay in their group
          const atStart = i === 0 && !(own && g === 'later')
          const atEnd = i === list.length - 1 && !(own && g === 'cover')
          const step = (by: number) => update((d) => (own ? { ...d, ...moveAcross({ cover: order('cover'), later: order('later') }, id, by) } : { ...d, [g]: moveBy(order(g), id, by) }))
          const hidden = draft.hidden.includes(id)
          const t = titleOf(id)
          return (
            <li
              key={id}
              draggable
              className={cn('ed-row', over === id && drag?.id !== id && 'ed-over')}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move'
                setDrag({ id, group: g })
              }}
              onDragOver={(e) => {
                if (drag?.group === g) {
                  e.preventDefault()
                  setOver(id)
                }
              }}
              onDrop={(e) => {
                e.preventDefault()
                if (drag?.group === g) update((d) => ({ ...d, [g]: moveOnto(order(g), drag.id, id) }))
                setDrag(null)
                setOver('')
              }}
              onDragEnd={() => {
                setDrag(null)
                setOver('')
              }}
            >
              <GripVertical className="ed-grip" aria-hidden />
              <label className="ed-title">
                <input type="checkbox" checked={!hidden} onChange={() => toggle(id)} />
                <span className={cn(hidden && 'text-faint line-through')}>{t}</span>
                {own && <span className="text-faint">{KIND[own.kind].toLowerCase()}</span>}
              </label>
              <button type="button" className="ed-icon" aria-label={`Move ${t} up`} disabled={atStart} onClick={() => step(-1)}>
                <ChevronUp className="size-3.5" aria-hidden />
              </button>
              <button type="button" className="ed-icon" aria-label={`Move ${t} down`} disabled={atEnd} onClick={() => step(1)}>
                <ChevronDown className="size-3.5" aria-hidden />
              </button>
              {own ? (
                <button type="button" className="ed-icon" aria-label={`Remove ${t}`} onClick={() => remove(id)}>
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              ) : (
                <button type="button" className="ed-icon" aria-label={`Reset ${t} to data`} title="Reset this section: show it, keep all items, restore edited text" onClick={() => reset(id)}>
                  <RotateCcw className="size-3.5" aria-hidden />
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )

  return (
    <aside className="ed-panel no-print" aria-label="Report editor">
      <h2 className="ed-title-lg">Edit report</h2>
      <p className="ed-help">Click a sentence on the page to change it; its x/n stays. Drag rows or use the arrows to reorder. Your draft is saved in this browser for this team, opponent and window.</p>
      {rows('cover', 'Cover page')}
      {rows('later', 'Later pages')}
      <section aria-label="Add block">
        <h3 className="ed-h">Add block</h3>
        <label className="ed-line">
          <span>After</span>
          <select className="ed-field" value={after} onChange={(e) => setAfter(e.target.value)}>
            <option value="">End of the report</option>
            {all.map((id) => (
              <option key={id} value={id}>
                {titleOf(id)}
              </option>
            ))}
          </select>
        </label>
        <div className="ed-btns">
          <button type="button" className="ed-btn" onClick={() => add('note')}>
            <Plus className="size-3.5" aria-hidden /> Note
          </button>
          <button type="button" className="ed-btn" onClick={() => add('list')}>
            <Plus className="size-3.5" aria-hidden /> List of {poolLabel}
          </button>
          <button type="button" className="ed-btn" onClick={() => add('check')}>
            <Plus className="size-3.5" aria-hidden /> Checklist
          </button>
          {hasMaps && (
            <button type="button" className="ed-btn" onClick={() => add('map')}>
              <Plus className="size-3.5" aria-hidden /> Map
            </button>
          )}
          {board && (
            <button type="button" className="ed-btn" onClick={() => add('board')}>
              <Plus className="size-3.5" aria-hidden /> {board.title}
            </button>
          )}
        </div>
      </section>
      <section aria-label="Templates">
        <h3 className="ed-h">Templates</h3>
        <p className="ed-help">A template keeps sections, order, own blocks and kept items, not edited text.</p>
        <form
          className="ed-line"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <input className="ed-field min-w-0 flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Template name" aria-label="Template name" />
          <button type="submit" className="ed-btn">
            Save current
          </button>
        </form>
        <ul>
          {templates.map((t) => (
            <li key={t.name} className="ed-row">
              <span className="ed-title">{t.name}</span>
              <button type="button" className="ed-btn" onClick={() => update((d) => ({ ...d, ...t.layout }))}>
                Apply
              </button>
              <button type="button" className="ed-icon" aria-label={`Delete template ${t.name}`} onClick={() => keepTemplates(templates.filter((x) => x.name !== t.name))}>
                <Trash2 className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {templates.length === 0 && <p className="ed-help">No template saved yet.</p>}
      </section>
      <button
        type="button"
        className="ed-btn"
        onClick={() => {
          if (confirm('Reset all: sections, order, own blocks, kept items and edited text go back to the data version?')) update(() => emptyDraft())
        }}
      >
        <RotateCcw className="size-3.5" aria-hidden /> Reset all
      </button>
    </aside>
  )
}
