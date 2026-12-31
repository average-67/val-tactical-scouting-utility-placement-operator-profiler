import { type KeyboardEvent, useState } from 'react'
import { AccuracyKind, type SpotsOut } from '@/api/generated'
import { MapView } from '@/components/map/map-view'
import { GoLink } from '@/components/shared/go'
import { HoldsUp } from '@/components/shared/holds-up'
import { CastIcon } from '@/components/shared/icons'
import { PlaceList } from '@/components/shared/place-list'
import { Button } from '@/components/ui/button'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useKept } from '@/hooks/use-kept'
import { useLinks } from '@/hooks/use-links'
import { hunts, type Mark, spotNear, WITHIN_M } from '@/lib/forecast/hunts'
import { placeAt } from '@/lib/game/callouts'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { capitalise, mapTitle, tellApart } from '@/lib/text/format'
import { StepMarks } from './call-bar'
import { Mark as Tick } from './outcome'

const STEP = 0.05
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
  ArrowDown: [0, STEP],
}
const CENTRE: Mark = { u: 0.5, v: 0.5 }
const inside = (x: number) => Math.min(1, Math.max(0, x))

type MarkLayerProps = { map: string; mark?: Mark; onMark?: (m: Mark) => void; onDone: () => void }

/** The map as one big button: a tap puts the mark there, the arrow keys move it. */
function MarkLayer({ map, mark, onMark, onDone }: MarkLayerProps) {
  const move = (e: KeyboardEvent) => {
    const by = ARROWS[e.key]
    if (!by) return
    e.preventDefault()
    const { u, v } = mark ?? CENTRE
    onMark?.({ u: inside(u + by[0]), v: inside(v + by[1]) })
  }
  return (
    <>
      {onMark && (
        <button
          type="button"
          aria-label={`Mark a place on ${mapTitle(map)}: press it, or use the arrow keys`}
          onKeyDown={move}
          onClick={(e) => {
            // a press of Enter or Space has no place on the map
            if (e.detail === 0) return void (mark && onDone())
            const box = e.currentTarget.getBoundingClientRect()
            onMark({
              u: inside((e.clientX - box.left) / box.width),
              v: inside((e.clientY - box.top) / box.height),
            })
          }}
          className="absolute inset-0 cursor-crosshair rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        />
      )}
      {mark && (
        <span
          aria-hidden
          className="pointer-events-none absolute z-10 size-7 -translate-1/2 rounded-full border-3 border-brand bg-background/40 shadow-2"
          style={{ left: `${100 * mark.u}%`, top: `${100 * mark.v}%` }}
        />
      )}
    </>
  )
}

const stepsOf = (right: boolean[], of: number, open: boolean) => ({
  no: open ? right.length + 1 : right.length,
  of,
  calls: Array.from({ length: of }, (_, i) => (i < right.length ? { you: right[i] } : undefined)),
})

type FindUtilityProps = { found: SpotsOut; map: string; team: string }

/** Their utility on defence, one ability at a time: mark where you expect it, then see their usual spots. */
export function FindUtility({ found, map, team }: FindUtilityProps) {
  const { row } = useAccuracyRows()
  const links = useLinks()
  const [marks, setMarks] = useKept<Mark[]>(`marks ${map}`, [])
  const [open, setOpen] = useKept(`mark open ${map}`, true)
  const [mark, setMark] = useState<Mark>()
  const [hover, setHover] = useState<string>()
  const all = hunts(found)
  const hunt = all.at(open ? marks.length : marks.length - 1)
  if (!hunt) return null
  const named = (
    <>
      {capitalise(hunt.agent)}'s{' '}
      <GoLink go={open ? undefined : links.ability(hunt.ability, map)}>
        {abilityTitle(hunt.ability).toLowerCase()}
      </GoLink>
    </>
  )
  const right = marks.map((m, i) => !!spotNear(m, all[i].spots, found))
  const hits = right.filter(Boolean).length
  const said = open ? mark : marks.at(-1)
  const near = !open && said && spotNear(said, hunt.spots, found)
  const over = marks.length === all.length
  const call = () => {
    if (!mark) return
    setMarks([...marks, mark])
    setMark(undefined)
    setOpen(false)
  }
  const idOf = (cell: number, i: number) => `${hunt.id} ${cell} ${i}`
  const names = tellApart(hunt.spots.map((s) => s.callout ?? 'Open ground'))
  return (
    <div className="grid gap-4">
      <StepMarks calls={stepsOf(right, all.length, open)} />
      <div className="grid items-start gap-(--g) @3xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <MapView
          map={map}
          unit="rounds"
          quiet
          hover={hover}
          onHover={setHover}
          points={
            open
              ? []
              : hunt.spots.map((s, i) => ({
                  id: idOf(s.cell, i),
                  ...cellToUv(s.cell, found.grid),
                  weight: s.rounds.count,
                  side: s.side,
                  agent: capitalise(s.agent),
                  ability: s.ability,
                  label: `${abilityTitle(s.ability)}${s.callout ? ` at ${names[i]}` : ''}`,
                  rate: s.rounds,
                }))
          }
          layer={
            <MarkLayer map={map} mark={said} onMark={open ? setMark : undefined} onDone={call} />
          }
        />
        <div className="grid gap-4 self-center">
          <div className="flex items-center gap-3">
            <CastIcon agent={capitalise(hunt.agent)} ability={hunt.ability} size={48} />
            <div>
              <h3 aria-live="polite" className="text-2xl leading-8 font-bold">
                {hunt.trap ? `Where does ${team} set ` : `From where does ${team} use `}
                {named}?
              </h3>
              <p className="text-label text-muted-foreground">On defence.</p>
            </div>
          </div>
          <p role="status" className="flex items-center gap-2 text-section font-semibold">
            {!open && <Tick right={!!near} />}
            {open
              ? said
                ? `Your mark: ${placeAt(map, said.u, said.v)}`
                : 'Press the map where you expect it.'
              : near
                ? `Found it, at ${near.callout ? names[hunt.spots.indexOf(near)] : 'their spot'}.`
                : `Not there. They like ${hunt.spots[0].callout ?? 'another spot'} most.`}
          </p>
          {!open && (
            <PlaceList
              unit="rounds"
              active={hover}
              onHover={setHover}
              rows={hunt.spots.map((s, i) => ({
                id: idOf(s.cell, i),
                name: names[i],
                side: s.side,
                share: s.rounds,
                league: s.league,
              }))}
            />
          )}
          <div className="flex flex-wrap items-center gap-4">
            {open ? (
              <Button size="touch" disabled={!mark} onClick={call}>
                Look here
              </Button>
            ) : over ? (
              <Button
                size="touch"
                variant="outline"
                onClick={() => {
                  setMarks([])
                  setOpen(true)
                }}
              >
                Look again
              </Button>
            ) : (
              <Button autoFocus size="touch" onClick={() => setOpen(true)}>
                Next one
              </Button>
            )}
            {marks.length > 0 && (
              <span className="flex items-center gap-2 text-muted-foreground">
                You found {hits}/{marks.length}, within {WITHIN_M} m
                <HoldsUp row={row(AccuracyKind.spots_own)} />
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
