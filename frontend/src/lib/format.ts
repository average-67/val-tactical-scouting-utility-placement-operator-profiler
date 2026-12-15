export const mapTitle = (map: string) => map[0].toUpperCase() + map.slice(1)

export const splitCsv = (s?: string) => (s ? s.split(',') : [])

export const agentKey = (a: string) => a.toLowerCase().replace(/[^a-z]/g, '')

export const sideWord = (side?: string) =>
  side === 'attacker' ? 'attack' : side === 'defender' ? 'defence' : ''

export const BUY: Record<string, string> = {
  pistol: 'Pistol rounds',
  eco: 'Eco',
  half: 'Half buy',
  full: 'Full buy',
}

export const capitalise = (a: string) => a.replace(/^./, (c) => c.toUpperCase())

export const sideTone = (side?: string) =>
  side === 'attacker' ? 'side-1' : side === 'defender' ? 'side-2' : 'chart-1'
