import { Download } from 'lucide-react'
import { useContext, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { dataLine, type Exported, sheetCsv } from '@/lib/report/csv'
import { EditorCtx, OrderCtx } from './dnd'

type CsvButtonProps = {
  known: Record<string, Exported>
  team: string
  opponent?: string
}

/** Downloads the sheet as it stands (order, hidden blocks, edits) as CSV, built in the browser: no request. */
export function CsvButton({ known, team, opponent }: CsvButtonProps) {
  const ed = useContext(EditorCtx)
  const { order } = useContext(OrderCtx)
  // shown with the page's other actions in the filter row, when that row is there
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useEffect(() => setSlot(document.getElementById(CSV_SLOT)), [])
  if (!ed) return null
  const save = () => {
    const csv = sheetCsv(ed.draft, [...order('cover'), ...order('later')], known, dataLine())
    const a = document.createElement('a')
    // the byte-order mark lets Excel read accents
    a.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `report-${team}${opponent ? `-vs-${opponent}` : ''}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const button = (
    <div className={slot ? 'contents' : 'no-print mb-2'}>
      <button
        type="button"
        onClick={save}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-label border-input transition-colors hover:border-brand hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Download className="size-3.5" aria-hidden /> Download spreadsheet (CSV)
      </button>
    </div>
  )
  return slot ? createPortal(button, slot) : button
}

export const CSV_SLOT = 'report-csv-slot'
