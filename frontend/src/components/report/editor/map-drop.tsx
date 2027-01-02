import { useDraggable, useDroppable } from '@dnd-kit/core'
import { type ReactNode, useContext } from 'react'
import { type Pin, placePin } from '@/lib/report/report-store'
import { Tip } from '@/components/shared/tips/hint'
import { cn } from '@/lib/utils'
import { DIRS, EditorCtx, type Spot } from './dnd'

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
          placePin(pins, {
            name: ed.picked,
            x: (e.clientX - r.left) / r.width,
            y: (e.clientY - r.top) / r.height,
          }),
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

const pinTip = (name: string) => ({
  title: `Drag ${name}`,
  rows: [
    { name: 'Move', value: 'Arrow keys' },
    { name: 'Remove', value: 'Delete' },
  ],
})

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
    <Tip tip={pinTip(pin.name)}>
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
            const to = { name: pin.name, x: pin.x + step[0] * 0.02, y: pin.y + step[1] * 0.02 }
            setPins(placePin(pins, to, index))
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
