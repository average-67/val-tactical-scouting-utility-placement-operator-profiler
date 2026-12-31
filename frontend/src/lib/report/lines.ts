import { GRID_LINE } from '@/lib/text/notices'

const USES_OPEN_ACCESS = true
export const dataLine = () => (USES_OPEN_ACCESS ? GRID_LINE : undefined)
