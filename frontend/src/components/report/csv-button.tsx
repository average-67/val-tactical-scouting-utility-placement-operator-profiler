import { Download } from 'lucide-react'
import { useContext } from 'react'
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
  return (
    <div className="no-print mb-2">
      <button
        type="button"
        onClick={save}
        className="inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1 text-label hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Download className="size-3.5" aria-hidden /> Download spreadsheet (CSV)
      </button>
    </div>
  )
}
