import { Side, Stance } from '@/api/generated'
export const mapTitle = (map: string) => map[0].toUpperCase() + map.slice(1)

export const splitCsv = (s?: string) => (s ? s.split(',') : [])

export const agentKey = (a: string) => a.toLowerCase().replace(/[^a-z]/g, '')

export const sideWord = (side?: string) =>
  side === Side.attacker ? 'attack' : side === Side.defender ? 'defence' : ''

export const SIDE_LABEL: Record<Side, string> = {
  [Side.attacker]: 'Attack',
  [Side.defender]: 'Defence',
}

export const SIDE_CHOICES = Object.values(Side).map((value) => ({
  value,
  label: SIDE_LABEL[value],
}))

export const STANCE_LABEL: Record<Stance, string> = {
  [Stance.forward]: 'forward',
  [Stance.held_back]: 'held back',
  [Stance.none]: 'no position',
}

export const BUY: Record<string, string> = {
  pistol: 'Pistol rounds',
  eco: 'Save',
  half: 'Force buy',
  full: 'Full buy',
}

export const tellApart = (names: string[]) =>
  names.map((name, i) =>
    names.indexOf(name) === names.lastIndexOf(name)
      ? name
      : `${name} ${names.slice(0, i + 1).filter((x) => x === name).length}`,
  )

export const capitalise = (a: string) => a.replace(/^./, (c) => c.toUpperCase())

export const sideTone = (side?: string) =>
  side === Side.attacker ? 'side-1' : side === Side.defender ? 'side-2' : 'chart-1'

export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
