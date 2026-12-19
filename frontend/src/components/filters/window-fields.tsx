import { Control, FilterChip, type PanelProps } from './filter-panel'
import { Options } from './select'
import { type WindowParts, windowChipSpecs, windowParts } from './window-parts'

type PatchControlsProps = { w: WindowParts }

function PatchControls({ w }: PatchControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
      <Control f={w.from} />
      {w.cur.from && <Control f={w.to} />}
    </div>
  )
}

type WindowProps = { p: PanelProps }

export function WindowControls({ p }: WindowProps) {
  const w = windowParts(p)
  const patched = w.patches.length > 0
  return (
    <>
      {w.season.choices.length > 0 && <Control f={w.season} />}
      {patched && <Control f={w.from} />}
      {patched && w.cur.from && <Control f={w.to} />}
    </>
  )
}

export function WindowChips({ p }: WindowProps) {
  const { w, chips } = windowChipSpecs(p)
  return chips.map((c) => (
    <FilterChip
      key={c.key}
      label={c.label.toLowerCase()}
      text={`${c.label}: ${c.text}`}
      idle={c.text === 'Any' && !c.changed}
      wide={c.wide}
      remove={c.changed ? c.reset : undefined}
      removeLabel={`Reset ${c.label.toLowerCase()}`}
    >
      {c.key === 'season' ? <Options f={w.season} done={() => {}} /> : <PatchControls w={w} />}
    </FilterChip>
  ))
}
