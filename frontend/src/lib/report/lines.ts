export const GRID_LINE = 'Official Riot Esports Data powered by GRID'
// shortcut: the contract does not say which games are Open Access, so the line is always on. Upgrade: a contract field replaces this constant.
export const USES_OPEN_ACCESS = true
export const dataLine = () => (USES_OPEN_ACCESS ? GRID_LINE : undefined)
