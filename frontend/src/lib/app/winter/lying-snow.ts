type Drift = { size: 'middle' | 'small'; corner: 'left' | 'right' }

const DRIFTS: (Drift | undefined)[] = [
  { size: 'middle', corner: 'left' },
  undefined,
  { size: 'middle', corner: 'right' },
  { size: 'small', corner: 'left' },
  undefined,
]

export const driftOf = (id: string) =>
  DRIFTS[[...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % DRIFTS.length]
