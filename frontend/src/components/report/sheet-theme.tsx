import './sheet-theme.css'
import type { ReactNode } from 'react'
import { Seg } from '@/components/shared/layout'
import { APP } from '@/lib/game/app'
import { SheetTheme, useSheetTheme } from '@/lib/report/sheet-theme'

const DARK_PAGE = `@media print { @page {
  background-color: ${APP.darkPage.paper};
${['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((box) => `  @${box} { color: ${APP.darkPage.text}; border-color: ${APP.darkPage.line}; }`).join('\n')}
} html, body { background: transparent !important; } }`

export function SheetThemePicker() {
  const { theme, set } = useSheetTheme()
  return (
    <Seg
      label="Paper"
      value={theme}
      options={[
        [SheetTheme.light, 'Light'],
        [SheetTheme.dark, 'Dark'],
      ]}
      onChange={set}
    />
  )
}

type SheetColoursProps = { children: ReactNode }

export function SheetColours({ children }: SheetColoursProps) {
  const theme = useSheetTheme((s) => s.theme)
  return (
    <div data-sheet={theme}>
      {children}
      {theme === SheetTheme.dark && <style>{DARK_PAGE}</style>}
    </div>
  )
}
