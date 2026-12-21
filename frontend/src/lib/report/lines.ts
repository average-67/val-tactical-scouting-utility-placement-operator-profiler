export const GRID_LINE = 'Official Riot Esports Data powered by GRID'
// shortcut: the contract does not say which games are Open Access, so the line is always on. Upgrade: a contract field replaces this constant.
export const USES_OPEN_ACCESS = true
/** The data line for the printout: only when the numbers include Open Access games. */
export const dataLine = () => (USES_OPEN_ACCESS ? GRID_LINE : undefined)

/** The slot id of a finding: the keep/reorder key on the sheet. */
export const findingKey = (f: { map: string; label: string }) => `${f.map}:${f.label}`
