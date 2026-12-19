import { useSortable } from '@dnd-kit/sortable'
import { CSS as Css } from '@dnd-kit/utilities'
import { ChevronDown, ChevronUp, GripVertical, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { type ReactNode, useContext, useRef, useState } from 'react'
import {
  addOwnBlock,
  newBlockTitle,
  removeOwnBlock,
  resetSection,
  toggleHidden,
} from '@/lib/report/draft-ops'
import { type Group, type OwnBlock, ReportBlockKind, emptyDraft } from '@/lib/report/report-store'
import { Tip } from '@/components/shared/hint'
import { cn } from '@/lib/utils'
import { Select } from '@/components/filters/filter-panel'
import { useTemplates } from './use-templates'
import { EditorCtx, OrderCtx, type BoardDef } from './dnd'
import { placeMessage, stepLists } from './section-moves'

export type TitleOf = (id: string) => string

const KIND: Record<OwnBlock['kind'], string> = {
  note: 'Note',
  list: 'List',
  map: 'Map',
  check: 'Checklist',
  board: 'Board',
}

const ICON = 'size-3.5'

type SectionRowProps = { id: string; title: string; children: ReactNode }

export function SectionRow({ id, title, children }: SectionRowProps) {
  const s = useSortable({ id })
  return (
    <li
      ref={s.setNodeRef}
      style={{ transform: Css.Translate.toString(s.transform), transition: s.transition }}
      className={cn('ed-row', s.isDragging && 'ed-lifted')}
    >
      <button
        type="button"
        ref={s.setActivatorNodeRef}
        className="ed-icon ed-handle"
        aria-label={`Drag ${title}`}
        {...s.attributes}
        {...s.listeners}
      >
        <GripVertical className={ICON} aria-hidden />
      </button>
      {children}
    </li>
  )
}

type SectionLineProps = {
  id: string
  group: Group
  index: number
  count: number
  titleOf: TitleOf
}

function SectionLine({ id, group, index, count, titleOf }: SectionLineProps) {
  const ed = useContext(EditorCtx)!
  const { order } = useContext(OrderCtx)
  const { draft, update, say } = ed
  const own = draft.own[id]
  const atStart = index === 0 && !(own && group === 'later')
  const atEnd = index === count - 1 && !(own && group === 'cover')
  const hidden = draft.hidden.includes(id)
  const title = titleOf(id)
  const step = (by: number) => {
    const lists = { cover: order('cover'), later: order('later') }
    const next = stepLists(lists, { id, group, own: !!own, by })
    update((d) => ({ ...d, ...next }))
    say(placeMessage(title, next, id))
  }
  return (
    <SectionRow id={id} title={title}>
      <label className="ed-title">
        <input
          type="checkbox"
          checked={!hidden}
          onChange={() => update((d) => toggleHidden(d, id))}
        />
        <span className={cn(hidden && 'text-faint line-through')}>{title}</span>
        {own && <span className="text-faint">{KIND[own.kind].toLowerCase()}</span>}
      </label>
      <button
        type="button"
        className="ed-icon"
        aria-label={`Move ${title} up`}
        disabled={atStart}
        onClick={() => step(-1)}
      >
        <ChevronUp className={ICON} aria-hidden />
      </button>
      <button
        type="button"
        className="ed-icon"
        aria-label={`Move ${title} down`}
        disabled={atEnd}
        onClick={() => step(1)}
      >
        <ChevronDown className={ICON} aria-hidden />
      </button>
      {own ? (
        <button
          type="button"
          className="ed-icon"
          aria-label={`Remove ${title}`}
          onClick={() => update((d) => removeOwnBlock(d, id))}
        >
          <Trash2 className={ICON} aria-hidden />
        </button>
      ) : (
        <Tip tip="Reset this section: show it, keep all items, restore edited text">
          <button
            type="button"
            className="ed-icon"
            aria-label={`Reset ${title} to data`}
            onClick={() => update((d) => resetSection(d, id))}
          >
            <RotateCcw className={ICON} aria-hidden />
          </button>
        </Tip>
      )}
    </SectionRow>
  )
}

type SectionGroupProps = { group: Group; heading: string; titleOf: TitleOf }

export function SectionGroup({ group, heading, titleOf }: SectionGroupProps) {
  const { order } = useContext(OrderCtx)
  const ids = order(group)
  return (
    <section aria-label={heading}>
      <h3 className="ed-h">{heading}</h3>
      <ul>
        {ids.map((id, i) => (
          <SectionLine
            key={id}
            id={id}
            group={group}
            index={i}
            count={ids.length}
            titleOf={titleOf}
          />
        ))}
      </ul>
    </section>
  )
}

type AddButtonProps = {
  kind: ReportBlockKind
  onAdd: (kind: ReportBlockKind) => void
  children: ReactNode
}

function AddButton({ kind, onAdd, children }: AddButtonProps) {
  return (
    <button type="button" className="ed-btn" onClick={() => onAdd(kind)}>
      <Plus className={ICON} aria-hidden /> {children}
    </button>
  )
}

type AddBlockProps = {
  all: string[]
  titleOf: TitleOf
  poolLabel: string
  hasMaps: boolean
  board?: BoardDef
}

export function AddBlock({ all, titleOf, poolLabel, hasMaps, board }: AddBlockProps) {
  const { update } = useContext(EditorCtx)!
  const { order } = useContext(OrderCtx)
  const [after, setAfter] = useState('')
  const add = (kind: ReportBlockKind) => {
    const id = `own-${crypto.randomUUID().slice(0, 8)}`
    const group: Group = after && order('cover').includes(after) ? 'cover' : 'later'
    const block = {
      id,
      kind,
      title: newBlockTitle(kind, { poolLabel, boardTitle: board?.title }),
      group,
      after: after || undefined,
      placed: order(group),
      rows: board?.rows,
    }
    update((d) => addOwnBlock(d, block))
    setAfter(id)
  }
  return (
    <section aria-label="Add block">
      <h3 className="ed-h">Add block</h3>
      <label className="ed-line">
        <span>After</span>
        <Select
          label="After"
          value={after}
          any="End of the report"
          options={all.map((id) => ({ value: id, label: titleOf(id) }))}
          onChange={setAfter}
        />
      </label>
      <div className="ed-btns">
        <AddButton kind={ReportBlockKind.note} onAdd={add}>
          Note
        </AddButton>
        <AddButton kind={ReportBlockKind.list} onAdd={add}>
          List of {poolLabel}
        </AddButton>
        <AddButton kind={ReportBlockKind.check} onAdd={add}>
          Checklist
        </AddButton>
        {hasMaps && (
          <AddButton kind={ReportBlockKind.map} onAdd={add}>
            Map
          </AddButton>
        )}
        {board && (
          <AddButton kind={ReportBlockKind.board} onAdd={add}>
            {board.title}
          </AddButton>
        )}
      </div>
    </section>
  )
}

type TemplatesProps = { game: string }

export function Templates({ game }: TemplatesProps) {
  const ed = useContext(EditorCtx)!
  const { order } = useContext(OrderCtx)
  const heading = useRef<HTMLHeadingElement>(null)
  const { templates, name, setName, save, apply, remove, undoApply, applied } = useTemplates({
    game,
    draft: ed.draft,
    update: ed.update,
    say: ed.say,
    keep: ed.keep,
    order,
  })
  return (
    <section aria-label="Templates">
      <h3 className="ed-h" tabIndex={-1} ref={heading}>
        Templates
      </h3>
      <p className="ed-help">
        A template keeps sections, order, own blocks and kept items, not edited text.
      </p>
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
      {applied && (
        <p className="ed-help">
          Template {applied} replaced your sections, notes and boards.{' '}
          <button
            type="button"
            className="ed-btn ed-undo"
            onClick={() => {
              undoApply()
              heading.current?.focus()
            }}
          >
            Undo
          </button>
        </p>
      )}
      {templates.length === 0 && <p className="ed-help">No template saved yet.</p>}
    </section>
  )
}

export function ResetAll() {
  const { update } = useContext(EditorCtx)!
  return (
    <button
      type="button"
      className="ed-btn"
      onClick={() => {
        if (
          confirm(
            'Reset all: sections, order, own blocks, kept items and edited text go back to the data version?',
          )
        )
          update(() => emptyDraft())
      }}
    >
      <RotateCcw className={ICON} aria-hidden /> Reset all
    </button>
  )
}
