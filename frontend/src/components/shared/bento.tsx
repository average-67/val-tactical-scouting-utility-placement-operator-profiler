import { tipOn } from '@/lib/app/tips'
import {
  closestCenter,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { GripVertical, Maximize2, Minimize2 } from 'lucide-react'
import {
  Children,
  type ComponentProps,
  type CSSProperties,
  createContext,
  isValidElement,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  useContext,
} from 'react'
import { flushSync } from 'react-dom'
import { inOrder, moveTile, resetTiles, turnTile, useBento } from '@/lib/app/bento'
import { stillMotion } from '@/lib/app/motion'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// of 12 columns; below 1280 px a row holds two tiles, or one from 7 columns up
const SPAN = {
  3: 'xl:col-span-3',
  4: 'xl:col-span-4',
  5: 'xl:col-span-5',
  6: 'xl:col-span-6',
  7: 'md:col-span-2 xl:col-span-7',
  8: 'md:col-span-2 xl:col-span-8',
  9: 'md:col-span-2 xl:col-span-9',
  12: 'md:col-span-2 xl:col-span-12',
} as const
export type Span = keyof typeof SPAN

const NARROW = { row: 'md:max-xl:col-span-2', tall: 'md:max-xl:row-span-2' } as const

const spanNow = (span: Span = 6, turned?: boolean): Span => (turned ? (span === 12 ? 6 : 12) : span)

type TileProps = {
  /** its name in the saved layout: keep it when the title changes */
  id: string
  span?: Span
  /** two rows high on a wide screen */
  tall?: boolean
  /** where a row holds two tiles: the whole row, or two rows high */
  narrow?: keyof typeof NARROW
  children: ReactNode
}

type Tools = {
  grip: ComponentProps<'button'>
  wide: boolean
  onTurn: () => void
}
const TileCtx = createContext<Tools | undefined>(undefined)
const PageCtx = createContext<{ page: string; lone?: string }>({ page: '' })

/** Where a row holds two tiles, the last one without a neighbour. */
export function loneTile(tiles: Pick<TileProps, 'id' | 'span' | 'narrow'>[], turned?: string[]) {
  const halves = tiles.flatMap(({ id, span, narrow }) =>
    spanNow(span, turned?.includes(id)) > 6 || narrow === 'row'
      ? []
      : narrow === 'tall'
        ? [id, id]
        : [id],
  )
  return halves.length % 2 ? halves.at(-1) : undefined
}

const nothing = () => null
const over: CollisionDetection = (args) => {
  const under = pointerWithin(args)
  return under.length ? under : closestCenter(args)
}

/** Let the tiles glide to their new places. */
const glide = (change: () => void) => {
  if (stillMotion() || !document.startViewTransition) return change()
  const root = document.documentElement
  root.dataset.glide = ''
  void document
    .startViewTransition(() => flushSync(change))
    .finished.finally(() => delete root.dataset.glide)
}

/** The light at the edge of a tile follows the pointer. */
const light = (e: PointerEvent) => {
  const tile = (e.target as Element).closest<HTMLElement>('.tile')
  if (!tile) return
  const { left, top } = tile.getBoundingClientRect()
  tile.style.setProperty('--mx', `${e.clientX - left}px`)
  tile.style.setProperty('--my', `${e.clientY - top}px`)
}

type BentoProps = {
  /** its name in the saved layout */
  page: string
  className?: string
  /** `Tile`s; the ones that draw nothing take no room */
  children: ReactNode
}

/** The one layout of every page: tiles in rows of 12 columns, equally high in a row. A coach can move and resize them, and the page remembers it. */
export function Bento({ page, className, children }: BentoProps) {
  const layout = useBento((s) => s.pages[page])
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const tiles = Children.toArray(children).filter((c): c is ReactElement<TileProps> =>
    isValidElement(c),
  )
  const ids = tiles.map((t) => t.props.id)
  const order = inOrder(ids, layout)
  const lone = loneTile(
    order.map((id) => tiles[ids.indexOf(id)]!.props),
    layout?.turned,
  )
  const drop = ({ active, over: at }: DragEndEvent) => {
    if (at && at.id !== active.id)
      glide(() => moveTile(page, ids, String(active.id), String(at.id)))
  }
  return (
    <PageCtx.Provider value={{ page, lone }}>
      <DndContext sensors={sensors} collisionDetection={over} onDragEnd={drop}>
        <SortableContext items={order} strategy={nothing}>
          <div
            onPointerMove={light}
            className={cn(
              'bento mt-(--g) grid grid-flow-dense grid-cols-[minmax(0,1fr)] gap-(--g) md:grid-cols-2 xl:grid-cols-12',
              className,
            )}
          >
            {order.map((id) => tiles[ids.indexOf(id)])}
          </div>
        </SortableContext>
      </DndContext>
      {layout && (
        <p className="mt-3 text-right print:hidden">
          <Button variant="ghost" onClick={() => glide(() => resetTiles(page))}>
            Put the tiles back
          </Button>
        </p>
      )}
    </PageCtx.Provider>
  )
}

/** One place in a `Bento`. The `Block` in it draws the grip and the size button. */
export function Tile({ id, span, tall, narrow, children }: TileProps) {
  const { page, lone } = useContext(PageCtx)
  const turned = useBento((s) => s.pages[page]?.turned?.includes(id))
  const s = useSortable({ id })
  const now = spanNow(span, turned)
  const lifted = s.transform && s.isDragging
  return (
    <TileCtx.Provider
      value={{
        grip: { ...s.attributes, ...s.listeners, ref: s.setActivatorNodeRef },
        wide: now === 12,
        onTurn: () => glide(() => turnTile(page, id)),
      }}
    >
      <div
        ref={s.setNodeRef}
        data-tile={id}
        data-over={(s.isOver && !s.isDragging) || undefined}
        data-lifted={s.isDragging || undefined}
        style={
          {
            '--tile': `tile-${id}`,
            translate: lifted ? `${s.transform!.x}px ${s.transform!.y}px` : undefined,
          } as CSSProperties
        }
        className={cn(
          '@container relative min-w-0 empty:hidden *:h-full',
          SPAN[now],
          tall && 'xl:row-span-2',
          tall && narrow === 'row' && 'xl:min-h-[27.5rem]', // the answer: the page does not jump when it comes
          (narrow || lone === id) && NARROW[narrow ?? 'row'],
        )}
      >
        {children}
      </div>
    </TileCtx.Provider>
  )
}

const TOOL =
  'grid size-7 place-items-center rounded-sm text-faint hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring max-md:size-11'

/** Move it, or give it the whole row. */
export function TileTools({ title }: { title: string }) {
  const tools = useContext(TileCtx)
  if (!tools) return null
  const Size = tools.wide ? Minimize2 : Maximize2
  return (
    <span className="absolute top-2 right-2 z-2 flex rounded-sm bg-card transition-opacity group-focus-within/tile:opacity-100 group-hover/tile:opacity-100 print:hidden pointer-fine:opacity-0">
      <button
        type="button"
        aria-label={`${tools.wide ? 'Smaller' : 'Whole row'}: ${title}`}
        {...tipOn(tools.wide ? 'Smaller' : 'Whole row')}
        onClick={tools.onTurn}
        className={cn(TOOL, 'max-md:hidden')}
      >
        <Size aria-hidden className="size-3.5" />
      </button>
      <button
        type="button"
        {...tools.grip}
        aria-label={`Move: ${title}`}
        {...tipOn('Drag to move')}
        className={cn(TOOL, 'cursor-grab touch-none active:cursor-grabbing')}
      >
        <GripVertical aria-hidden className="size-4" />
      </button>
    </span>
  )
}
