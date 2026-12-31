import { useDraggable } from '@dnd-kit/core'
import { useContext, useState } from 'react'
import { capitalise } from '@/lib/text/format'
import { COVER, toggleHidden } from '@/lib/report/draft-ops'
import type { OwnBlock } from '@/lib/report/report-store'
import { Tip } from '@/components/shared/tips/hint'
import { cn } from '@/lib/utils'
import { History, Palette, Templates } from './panel-parts'
import { EditorCtx, type BoardDef, type Entity, type SectionDef, type Spot } from './dnd'

type TrayProps = { label: string }

function Tray({ label }: TrayProps) {
  const ed = useContext(EditorCtx)!
  const [q, setQ] = useState('')
  const t = q.trim().toLowerCase()
  const seen = new Set<string>()
  const all = [...ed.pool, ...(ed.board?.entity ?? [])].filter(
    (e) => !seen.has(e.name) && seen.add(e.name),
  )
  const shown = t
    ? all.filter((e) => e.name.toLowerCase().includes(t))
    : ed.pool.length
      ? ed.pool
      : all
  const Label = capitalise(label)
  return (
    <section aria-label={`${Label} to drag`}>
      <h3 className="ed-h">{Label} to drag</h3>
      <p className="ed-help">Onto a board row or a map.</p>
      <input
        type="search"
        spellCheck={false}
        className="ed-field mb-1.5 w-full"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={`Search ${label}`}
        aria-label={`Search ${label}`}
      />
      <ul className="ed-tray">
        {shown.map((e) => (
          <TrayItem key={e.name} e={e} />
        ))}
      </ul>
      {shown.length === 0 && (
        <p className="ed-help">
          No {label} match "{q}".
        </p>
      )}
    </section>
  )
}

type TrayItemProps = { e: Entity }

function TrayItem({ e }: TrayItemProps) {
  const ed = useContext(EditorCtx)!
  const d = useDraggable({
    id: `tray:${e.name}`,
    data: { type: 'copy', label: e.name, name: e.name, kind: 'entity' } satisfies Spot,
  })
  const on = ed.picked === e.name
  return (
    <li>
      <Tip tip={e.name}>
        <button
          type="button"
          ref={d.setNodeRef}
          className={cn('ed-tray-item', d.isDragging && 'ed-dragging')}
          aria-label={e.name}
          {...d.attributes}
          aria-pressed={on}
          {...d.listeners}
          onClick={() => {
            ed.pick(on ? '' : e.name)
            ed.say(on ? `${e.name} put back.` : `${e.name} chosen: press a map to place it.`)
          }}
        >
          {e.icon}
        </button>
      </Tip>
    </li>
  )
}

function CoverParts() {
  const { draft, update } = useContext(EditorCtx)!
  return (
    <section aria-label="Cover">
      <h3 className="ed-h">On the cover</h3>
      <div className="ed-btns">
        {Object.values(COVER).map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className="ed-btn ed-onoff"
            aria-pressed={!draft.hidden.includes(id)}
            onClick={() => update((d) => toggleHidden(d, id))}
          >
            {label}
          </button>
        ))}
      </div>
    </section>
  )
}

type PanelProps = {
  game: string
  sections: SectionDef[]
  poolLabel: string
  hasMaps: boolean
  board?: BoardDef
  onAdd: (a: { kind?: OwnBlock['kind']; section?: string }) => void
}

export function Panel({ game, sections, poolLabel, hasMaps, board, onAdd }: PanelProps) {
  const ed = useContext(EditorCtx)!
  return (
    <aside className="ed-panel no-print" aria-label="Report editor" data-tip-theme="neutral">
      <History known={sections.map((s) => s.id)} />
      {!ed.saved && (
        <p className="ed-overflow" role="alert">
          Your changes are not saved: this browser's storage is full or blocked. Print the report
          before you leave.
        </p>
      )}
      <CoverParts />
      <Palette
        sections={sections}
        poolLabel={poolLabel}
        hasMaps={hasMaps}
        board={board}
        onAdd={onAdd}
      />
      <Tray label={poolLabel} />
      <Templates game={game} />
    </aside>
  )
}
