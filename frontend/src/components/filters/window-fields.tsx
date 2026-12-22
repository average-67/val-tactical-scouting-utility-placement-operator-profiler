import { FilterChip } from './filter-chip'
import { Control, type PanelProps } from './filter-panel'
import { Options } from './select'
import { windowChipSpecs, windowParts } from './window-parts'

type WindowProps = { p: PanelProps }

export function WindowControls({ p }: WindowProps) {
  const w = windowParts(p)
  return (
    <>
      {w.season.choices.length > 0 && <Control f={w.season} />}
      {w.event.choices.length > 0 && <Control f={w.event} />}
      {w.patch.choices.length > 0 && <Control f={w.patch} />}
    </>
  )
}

export function WindowChips({ p }: WindowProps) {
  return windowChipSpecs(p).chips.map((c) => (
    <FilterChip
      key={c.key}
      rank={c.key}
      label={c.label.toLowerCase()}
      text={`${c.label}: ${c.text}`}
      idle={c.text === 'Any' && !c.changed}
      remove={c.changed ? c.reset : undefined}
      removeLabel={`Reset ${c.label.toLowerCase()}`}
    >
      <Options f={c.field} done={() => {}} />
    </FilterChip>
  ))
}
