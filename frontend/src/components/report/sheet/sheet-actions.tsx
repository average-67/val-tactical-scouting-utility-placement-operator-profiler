import { Download } from 'lucide-react'
import { useContext, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Seg } from '@/components/shared/layout/block'
import { Button } from '@/components/ui/button'
import { type Exported, sheetCsv } from '@/lib/report/csv'
import { applyLayout, layoutOf, type ReadyLayout } from '@/lib/report/layouts'
import { dataLine } from '@/lib/report/lines'
import { EditorCtx, OrderCtx } from '@/components/report/editor/dnd'
import { EXTRA_ACTIONS } from '@/components/report/report'

type SheetActionsProps = {
  known: Record<string, Exported>
  layouts: ReadyLayout[]
  team: string
  opponent?: string
}

const never = () => () => {}
const actions = () => document.getElementById(EXTRA_ACTIONS)

export function SheetActions({ known, layouts, team, opponent }: SheetActionsProps) {
  const ed = useContext(EditorCtx)
  const { order } = useContext(OrderCtx)
  const row = useSyncExternalStore(never, actions)
  if (!ed || !row) return null
  const ids = Object.keys(known)
  const save = () => {
    const csv = sheetCsv(ed.draft, order, known, dataLine())
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `report-${team}${opponent ? `-vs-${opponent}` : ''}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  return createPortal(
    <>
      <Button
        variant="outline"
        onClick={save}
        className="inline-flex h-8 items-center gap-1.5 px-3 text-label"
      >
        <Download className="size-3.5" aria-hidden /> Spreadsheet
      </Button>
      <Seg
        label="Sheet"
        value={layoutOf(ed.draft, layouts, ids) ?? ''}
        options={layouts.map((l) => [l.id, l.label] as const)}
        onChange={(id) => {
          const l = layouts.find((x) => x.id === id)!
          ed.update((d) => applyLayout(d, l, ids))
          ed.say(`${l.label}: undo brings your sheet back.`)
        }}
      />
    </>,
    row,
  )
}
