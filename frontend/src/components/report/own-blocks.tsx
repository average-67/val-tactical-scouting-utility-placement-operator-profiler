import {
  type ComponentType,
  type ElementType,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { X } from 'lucide-react'
import { type OwnBlock, ReportBlockKind } from '@/lib/report/report-store'
import { cn } from '@/lib/utils'
import { Select } from '@/components/filters/filter-panel'
import { GoLink } from '@/components/shared/go'
import { EditorCtx } from './dnd'

type BoardProps = {
  id: string
  rows: NonNullable<OwnBlock['rows']>
  setRows: (rows: NonNullable<OwnBlock['rows']>) => void
  editing: boolean
}
type MapDropProps = {
  block: string
  pins: NonNullable<OwnBlock['pins']>
  setPins: (pins: NonNullable<OwnBlock['pins']>) => void
  editing: boolean
  children: ReactNode
}

type EditableProps = {
  as?: ElementType
  value: string
  onCommit: (v: string) => void
  className?: string
  multiline?: boolean
  label: string
  placeholder?: string
}

export function Editable({
  as: Tag = 'span',
  value: given,
  onCommit,
  className,
  multiline,
  label,
  placeholder,
}: EditableProps) {
  // names in the data can end with a space; the text on the page never does
  const value = given.trim()
  const ref = useRef<HTMLElement>(null)
  const timer = useRef<number>(undefined)
  const before = useRef(value)
  const flush = () => {
    window.clearTimeout(timer.current)
    const el = ref.current
    const t = (el?.textContent ?? '').trim()
    if (el && (t || placeholder) && t !== value) onCommit(t)
  }
  const latest = useRef(flush)
  useLayoutEffect(() => {
    latest.current = flush
  })
  useLayoutEffect(() => {
    const el = ref.current
    if (el && (el.textContent ?? '').trim() !== value) el.textContent = value
  }, [value])
  useLayoutEffect(() => {
    const hide = () => latest.current()
    window.addEventListener('pagehide', hide)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('pagehide', hide)
      document.removeEventListener('visibilitychange', hide)
      latest.current()
    }
  }, [])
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
      onFocus={() => {
        before.current = value
      }}
      onInput={() => {
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => latest.current(), 600)
      }}
      onBlur={(e: FocusEvent<HTMLElement>) => {
        window.clearTimeout(timer.current)
        const t = (e.currentTarget.textContent ?? '').trim()
        if ((t || placeholder) && t !== value) onCommit(t)
        else e.currentTarget.textContent = value
      }}
      onKeyDown={(e: KeyboardEvent<HTMLElement>) => {
        if (e.key === 'Escape' || (e.key === 'Enter' && !multiline)) {
          e.preventDefault()
          if (e.key === 'Escape') e.currentTarget.textContent = before.current
          e.currentTarget.blur()
        }
      }}
    />
  )
}

type OwnViewProps = {
  id: string
  b: OwnBlock
  BoardView: ComponentType<BoardProps>
  MapDropView: ComponentType<MapDropProps>
}

export function OwnView({ id, b, BoardView, MapDropView }: OwnViewProps) {
  const ed = useContext(EditorCtx)!
  const patch = (p: Partial<OwnBlock>) =>
    ed.update((d) => ({ ...d, own: { ...d.own, [id]: { ...d.own[id], ...p } } }))
  const { editing } = ed
  const map = ed.maps?.find((m) => m.id === b.map)
  return (
    <div className="rp-block">
      {editing ? (
        <Editable
          as="h2"
          className="rp-h2"
          value={b.title}
          label="Block heading"
          onCommit={(v) => patch({ title: v })}
        />
      ) : (
        <h2 className="rp-h2">{b.title}</h2>
      )}
      {b.kind === ReportBlockKind.note &&
        (editing ? (
          <Editable
            as="p"
            multiline
            className="ed-note"
            value={b.text}
            label="Note text"
            placeholder="Write a note for the desk"
            onCommit={(v) => patch({ text: v })}
          />
        ) : (
          b.text && <p className="ed-note">{b.text}</p>
        ))}
      {b.kind === ReportBlockKind.list && (
        <>
          <ul className="ed-ents">
            {b.items.map((name) => {
              const known = ed.pool.find((e) => e.name === name)
              return (
                <li key={name}>
                  {known?.icon}
                  <span>
                    <GoLink go={editing ? undefined : known?.go}>{name}</GoLink>
                  </span>
                  {editing && (
                    <button
                      type="button"
                      className="ed-icon no-print"
                      aria-label={`Remove ${name}`}
                      onClick={() => patch({ items: b.items.filter((x) => x !== name) })}
                    >
                      <X className="size-3.5" aria-hidden />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          {editing && (
            <div className="no-print mt-2">
              <Select
                label="Add from this page"
                value=""
                any="Add from this page…"
                options={ed.pool
                  .filter((e) => !b.items.includes(e.name))
                  .map((e) => ({ value: e.name, label: e.name }))}
                onChange={(v) => v && patch({ items: [...b.items, v] })}
              />
            </div>
          )}
        </>
      )}
      {b.kind === ReportBlockKind.check && <Checklist b={b} patch={patch} editing={editing} />}
      {b.kind === ReportBlockKind.board && (
        <BoardView
          id={id}
          rows={b.rows ?? []}
          setRows={(rows) => patch({ rows })}
          editing={editing}
        />
      )}
      {b.kind === ReportBlockKind.map && (
        <>
          {map ? (
            <MapDropView
              block={id}
              pins={b.pins ?? []}
              setPins={(pins) => patch({ pins })}
              editing={editing}
            >
              {map.node}
            </MapDropView>
          ) : (
            !editing && null
          )}
          {editing && (
            <div className="no-print mt-2">
              <Select
                label="Map"
                value={b.map}
                any="Choose a map…"
                options={(ed.maps ?? []).map((m) => ({ value: m.id, label: m.label }))}
                onChange={(v) => patch({ map: v })}
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}

type ChecklistProps = {
  b: OwnBlock
  patch: (p: Partial<OwnBlock>) => void
  editing: boolean
}

function Checklist({ b, patch, editing }: ChecklistProps) {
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
          <li key={i}>
            <input
              type="checkbox"
              checked={checked.includes(t)}
              aria-label={`Done: ${t}`}
              onChange={() =>
                patch({
                  checked: checked.includes(t) ? checked.filter((x) => x !== t) : [...checked, t],
                })
              }
            />
            {editing ? (
              <Editable
                value={t}
                label="Checklist item"
                onCommit={(v) => {
                  if (v && !b.items.includes(v))
                    patch({
                      items: b.items.map((x, j) => (j === i ? v : x)),
                      checked: checked.map((x) => (x === t ? v : x)),
                    })
                }}
              />
            ) : (
              <span>{t}</span>
            )}
            {editing && (
              <button
                type="button"
                className="ed-icon no-print"
                aria-label={`Remove ${t}`}
                onClick={() =>
                  patch({
                    items: b.items.filter((x) => x !== t),
                    checked: checked.filter((x) => x !== t),
                  })
                }
              >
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
          <input
            className="ed-field min-w-0 flex-1"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            placeholder="Add an item, e.g. confirm side choice"
            aria-label="New checklist item"
          />
          <button type="submit" className="ed-btn">
            Add
          </button>
        </form>
      )}
    </>
  )
}
