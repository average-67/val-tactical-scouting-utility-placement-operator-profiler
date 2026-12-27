import { Control, type PanelProps } from './filter-panel'
import { windowParts } from './window-parts'

type WindowProps = { p: PanelProps }

export function WindowControls({ p }: WindowProps) {
  const w = windowParts(p)
  const patched = w.patches.length > 0
  return (
    <>
      {w.season.choices.length > 0 && <Control f={w.season} />}
      {w.event.choices.length > 0 && <Control f={w.event} />}
      {patched && <Control f={w.from} />}
      {patched && w.cur.from && <Control f={w.to} />}
    </>
  )
}
