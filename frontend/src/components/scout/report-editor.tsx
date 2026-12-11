import { ChevronDown, ChevronUp, GripVertical, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { type ElementType, type ReactNode, createContext, useContext, useLayoutEffect, useRef, useState } from 'react'
import { type Draft, type Group, type OwnBlock, type Template, draftKey as makeDraftKey, emptyDraft, insertAfter, loadDraft, loadTemplates, moveBy, moveOnto, reconcile, saveDraft, saveTemplates, useEditMode } from '@/lib/report-store'
import { cn } from '@/lib/utils'

export { draftKey } from '@/lib/report-store'

/** Same file in both apps: the report editor. Routes list their sections; the editor hides, orders, edits and adds around them. */

export type SectionDef = { id: string; title: string; group: Group; render: () => ReactNode }
export type Entity = { name: string; icon: ReactNode }
export type MapChoice = { id: string; label: string; node: ReactNode }

type Api = {
  editing: boolean
  draft: Draft
  update: (fn: (d: Draft) => Draft) => void
  setText: (id: string, value?: string, orig?: string) => void
  toggleItem: (section: string, key: string) => void
  pool: Entity[]
  maps?: MapChoice[]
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

type Props = { game: string; team: string; opponent: string; window?: string; sections: SectionDef[]; pool?: Entity[]; poolLabel?: string; maps?: MapChoice[]; children: ReactNode }

/** Wraps the Paper: the draft store, the outline panel while editing, and the section list the routes render with `Sections`. */
export function ReportEditor(props: Props) {
  const key = makeDraftKey(props.game, props.team, props.opponent, props.window)
  return <Inner key={key} storeKey={key} {...props} />
}

function Inner({ storeKey, game, sections, pool = [], poolLabel = 'items', maps, children }: Props & { storeKey: string }) {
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
          {editing && <Panel game={game} sections={sections} poolLabel={poolLabel} hasMaps={!!maps?.length} />}
          {children}
        </div>
      </OrderCtx.Provider>
    </EditorCtx.Provider>
  )
}

const KIND: Record<OwnBlock['kind'], string> = { note: 'Note', list: 'List', map: 'Map' }

function Panel({ game, sections, poolLabel, hasMaps }: { game: string; sections: SectionDef[]; poolLabel: string; hasMaps: boolean }) {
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
    update((d) => ({ ...d, [group]: insertAfter(order(group), after || undefined, id), own: { ...d.own, [id]: { kind, title: kind === 'note' ? 'Notes' : kind === 'list' ? `Our ${poolLabel}` : 'Map', text: '', items: [], map: '' } } }))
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
              <button type="button" className="ed-icon" aria-label={`Move ${t} up`} disabled={i === 0} onClick={() => update((d) => ({ ...d, [g]: moveBy(order(g), id, -1) }))}>
                <ChevronUp className="size-3.5" aria-hidden />
              </button>
              <button type="button" className="ed-icon" aria-label={`Move ${t} down`} disabled={i === list.length - 1} onClick={() => update((d) => ({ ...d, [g]: moveBy(order(g), id, 1) }))}>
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
          {hasMaps && (
            <button type="button" className="ed-btn" onClick={() => add('map')}>
              <Plus className="size-3.5" aria-hidden /> Map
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
