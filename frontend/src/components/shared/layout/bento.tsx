import { tipOn } from '@/lib/app/tips/tips'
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
  type ReactElement,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import { inOrder, moveTile, resetTiles, turnTile, useBento } from '@/lib/app/bento'
import { grown } from '@/lib/app/grow'
import { stillMotion } from '@/lib/app/motion/motion'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { LyingSnow } from '@/components/app/winter/lying-snow'
import { driftOf } from '@/lib/app/winter/lying-snow'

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
  id: string
  span?: Span
  tall?: boolean
  narrow?: keyof typeof NARROW
  children: ReactNode
}

type Tools = {
  grip: ComponentProps<'button'>
  wide: boolean
  onTurn: () => void
}
const TileCtx = createContext<Tools | undefined>(undefined)
type PageOf = { page: string; lone?: string; wider?: Map<string, number>; empty?: string[] }
const PageCtx = createContext<PageOf>({ page: '' })

const ROW = 12

export function widerTiles(
  tiles: Pick<TileProps, 'id' | 'span' | 'tall'>[],
  turned: string[] = [],
) {
  const wider = new Map<string, number>()
  let used = 0
  let last: { id: string; span: number } | undefined
  let tall = 0
  for (const t of tiles) {
    const span = spanNow(t.span, turned.includes(t.id))
    if (tall > 0) {
      tall -= t.tall ? 2 * span : span
      continue
    }
    if (last && used > 0 && used + span > ROW) {
      if (!turned.includes(last.id)) wider.set(last.id, last.span + ROW - used)
      used = 0
    }
    if (t.tall && span < ROW) {
      tall = 2 * (ROW - used - span)
      used = 0
      last = undefined
      continue
    }
    used = (used + span) % ROW
    last = { id: t.id, span }
  }
  if (last && used > 0 && !turned.includes(last.id)) wider.set(last.id, last.span + ROW - used)
  return wider
}

const isEmpty = (el: Element) => [...el.children].every((c) => c.matches('[data-snow]'))

function useEmptyTiles(tiles: string) {
  const grid = useRef<HTMLDivElement>(null)
  const [empty, setEmpty] = useState('')
  useLayoutEffect(() => {
    const all = [...grid.current!.querySelectorAll<HTMLElement>(':scope > [data-tile]')]
    const look = () =>
      setEmpty(
        all
          .filter(isEmpty)
          .map((el) => el.dataset.tile)
          .join(),
      )
    const watch = new MutationObserver(look)
    for (const el of all) watch.observe(el, { childList: true })
    look()
    return () => watch.disconnect()
  }, [tiles])
  return { grid, empty: empty.split(',') }
}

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

const glide = (change: () => void) => {
  if (stillMotion() || !document.startViewTransition) return change()
  const root = document.documentElement
  root.dataset.glide = ''
  void document
    .startViewTransition(() => flushSync(change))
    .finished.finally(() => delete root.dataset.glide)
}

type BentoProps = {
  page: string
  className?: string
  children: ReactNode
}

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
  const { grid, empty } = useEmptyTiles(order.join())
  const shown = order.filter((id) => !empty.includes(id)).map((id) => tiles[ids.indexOf(id)]!.props)
  const lone = loneTile(shown, layout?.turned)
  const wider = widerTiles(shown, layout?.turned)
  const drop = ({ active, over: at }: DragEndEvent) => {
    if (at && at.id !== active.id)
      glide(() => moveTile(page, ids, String(active.id), String(at.id)))
  }
  return (
    <PageCtx.Provider value={{ page, lone, wider, empty }}>
      <DndContext
        sensors={sensors}
        collisionDetection={over}
        autoScroll={{ acceleration: 10 * grown() }}
        onDragEnd={drop}
      >
        <SortableContext items={order} strategy={nothing}>
          <div
            ref={grid}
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

export function Tile({ id, span, tall, narrow, children }: TileProps) {
  const { page, lone, wider, empty } = useContext(PageCtx)
  const turned = useBento((s) => s.pages[page]?.turned?.includes(id))
  const s = useSortable({ id })
  const now = spanNow(span, turned)
  const lifted = s.transform && s.isDragging
  const drift = driftOf(id)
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
        hidden={empty?.includes(id)}
        data-over={(s.isOver && !s.isDragging) || undefined}
        data-lifted={s.isDragging || undefined}
        style={
          {
            '--tile': `tile-${id}`,
            '--span': wider?.get(id),
            translate: lifted ? `${s.transform!.x}px ${s.transform!.y}px` : undefined,
          } as CSSProperties
        }
        className={cn(
          '@container relative min-w-0 *:h-full',
          SPAN[now],
          wider?.has(id) && 'xl:col-span-(--span)',
          tall && 'xl:row-span-2',
          tall && narrow === 'row' && 'xl:min-h-[27.5rem]',
          (narrow || lone === id) && NARROW[narrow ?? 'row'],
        )}
      >
        {children}
        {drift && <LyingSnow place={`${page}:${id}`} {...drift} />}
      </div>
    </TileCtx.Provider>
  )
}

const TOOL =
  'grid size-7 place-items-center rounded-sm text-faint hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring max-md:size-11'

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
