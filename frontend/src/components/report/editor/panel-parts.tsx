import { useDraggable } from '@dnd-kit/core'
import {
  FilePlus2,
  Grid3x3,
  ListChecks,
  Map as MapIcon,
  Redo2,
  RotateCcw,
  StickyNote,
  Trash2,
  Undo2,
  Users,
} from 'lucide-react'
import { type ReactNode, useContext } from 'react'
import { blankDraft } from '@/lib/report/draft-ops'
import { type OwnBlock, ReportBlockKind, emptyDraft } from '@/lib/report/report-store'
import { Tip } from '@/components/shared/tips/hint'
import { useTemplates } from './use-templates'
import { EditorCtx, OrderCtx, type BoardDef, type SectionDef, type Spot } from './dnd'

const ICON = 'size-3.5'

type AddProps = {
  onAdd: (a: { kind?: OwnBlock['kind']; section?: string }) => void
}

type PaletteItemProps = AddProps & {
  label: string
  icon?: ReactNode
  kind?: OwnBlock['kind']
  section?: string
}

function PaletteItem({ label, icon, kind, section, onAdd }: PaletteItemProps) {
  const d = useDraggable({
    id: `new:${section ?? kind}`,
    data: { type: 'new', label, kind, section } satisfies Spot,
  })
  return (
    <li>
      <button
        type="button"
        ref={d.setNodeRef}
        className="ed-block"
        {...d.attributes}
        {...d.listeners}
        onClick={() => onAdd({ kind, section })}
      >
        {icon}
        {label}
      </button>
    </li>
  )
}

type PaletteProps = AddProps & {
  sections: SectionDef[]
  poolLabel: string
  hasMaps: boolean
  board?: BoardDef
}

export function Palette({ sections, poolLabel, hasMaps, board, onAdd }: PaletteProps) {
  const { draft } = useContext(EditorCtx)!
  const off = [
    ...sections,
    ...Object.entries(draft.own).map(([id, b]) => ({ id, title: b.title || 'Block' })),
  ].filter((s) => draft.hidden.includes(s.id))
  const own = [
    {
      kind: ReportBlockKind.note,
      label: 'Text',
      icon: <StickyNote className={ICON} aria-hidden />,
    },
    {
      kind: ReportBlockKind.check,
      label: 'Checklist',
      icon: <ListChecks className={ICON} aria-hidden />,
    },
    {
      kind: ReportBlockKind.list,
      label: poolLabel.replace(/^./, (c) => c.toUpperCase()),
      icon: <Users className={ICON} aria-hidden />,
    },
    ...(hasMaps
      ? [
          {
            kind: ReportBlockKind.map,
            label: 'Map to draw on',
            icon: <MapIcon className={ICON} aria-hidden />,
          },
        ]
      : []),
    ...(board
      ? [
          {
            kind: ReportBlockKind.board,
            label: board.title,
            icon: <Grid3x3 className={ICON} aria-hidden />,
          },
        ]
      : []),
  ]
  return (
    <section aria-label="Blocks">
      <h3 className="ed-h">Drag onto the sheet</h3>
      <ul className="ed-blocks">
        {own.map((b) => (
          <PaletteItem key={b.kind} {...b} onAdd={onAdd} />
        ))}
      </ul>
      {off.length > 0 && (
        <>
          <h3 className="ed-h mt-3">Off the sheet</h3>
          <ul className="ed-blocks">
            {off.map((x) => (
              <PaletteItem key={x.id} label={x.title} section={x.id} onAdd={onAdd} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

const step = (title: string, keys: string, can: boolean) => ({
  title: can ? title : `Nothing to ${title.toLowerCase()}`,
  keys,
})

export function History({ known }: { known: string[] }) {
  const ed = useContext(EditorCtx)!
  return (
    <div className="ed-btns">
      <Tip tip={step('Undo', 'Ctrl Z', ed.canUndo)}>
        <button
          type="button"
          className="ed-icon"
          aria-label="Undo"
          aria-disabled={!ed.canUndo}
          onClick={ed.canUndo ? ed.undo : undefined}
        >
          <Undo2 className={ICON} aria-hidden />
        </button>
      </Tip>
      <Tip tip={step('Redo', 'Ctrl Shift Z', ed.canRedo)}>
        <button
          type="button"
          className="ed-icon"
          aria-label="Redo"
          aria-disabled={!ed.canRedo}
          onClick={ed.canRedo ? ed.redo : undefined}
        >
          <Redo2 className={ICON} aria-hidden />
        </button>
      </Tip>
      <button
        type="button"
        className="ed-btn"
        onClick={() => ed.update((d) => blankDraft(d, known))}
      >
        <FilePlus2 className={ICON} aria-hidden /> Start empty
      </button>
      <button type="button" className="ed-btn" onClick={() => ed.update(() => emptyDraft())}>
        <RotateCcw className={ICON} aria-hidden /> Back to the data
      </button>
    </div>
  )
}

type TemplatesProps = { game: string }

export function Templates({ game }: TemplatesProps) {
  const ed = useContext(EditorCtx)!
  const { order } = useContext(OrderCtx)
  const { templates, name, setName, save, apply, remove } = useTemplates({
    game,
    draft: ed.draft,
    update: ed.update,
    say: ed.say,
    keep: ed.keep,
    order,
  })
  return (
    <section aria-label="Templates">
      <h3 className="ed-h">Templates</h3>
      <form
        className="ed-line"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <input
          className="ed-field min-w-0 flex-1"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Template name"
          aria-label="Template name"
        />
        <button type="submit" className="ed-btn">
          Save current
        </button>
      </form>
      <ul>
        {templates.map((t) => (
          <li key={t.name} className="ed-row">
            <span className="ed-title">{t.name}</span>
            <button type="button" className="ed-btn" onClick={() => apply(t)}>
              Apply
            </button>
            <button
              type="button"
              className="ed-icon"
              aria-label={`Delete template ${t.name}`}
              onClick={() => remove(t)}
            >
              <Trash2 className={ICON} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {templates.length === 0 && (
        <p className="ed-help">Save this layout to use it for the next opponent.</p>
      )}
    </section>
  )
}
