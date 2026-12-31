const LOW = 2
const HIGH = 4
const CORNER = 1.5
const TAIL = 6

const wave = (x: number, seed: number) => Math.sin(x / 4 + seed) + Math.sin(x / 9 + seed * 2.3)
const between = (low: number, n: number, high: number) => Math.max(low, Math.min(high, n))

export function lyingSnow(long: number, seed: number) {
  const x = Array.from({ length: long }, (_, i) => i)
  const over = x.map((i) => {
    const room = Math.min(Math.ceil((i + 1) / CORNER), Math.ceil((long - i) / TAIL))
    return between(1, Math.round(2.4 + wave(i, seed)), Math.min(HIGH, room))
  })
  const under = x.map((i) =>
    over[i] < 2 ? 0 : Math.round(between(0, wave(i * 1.9, seed + 4) + 1, LOW)),
  )
  return Array.from({ length: HIGH + LOW }, (_, row) => {
    const y = HIGH - 1 - row
    return x
      .map((i) => {
        if (y >= over[i] || -y > under[i]) return '.'
        if (y >= 0 || -y < under[i]) return 'c'
        return (i + row) % 2 ? 's' : 'c'
      })
      .join('')
  })
}

const DOTS = 4

export function snowGround(long: number, high: number) {
  const turn = (x: number, times: number) => Math.sin((2 * Math.PI * x * times) / long)
  const top = Array.from({ length: long }, (_, x) =>
    Math.round(high / 2 + (turn(x, 1) + turn(x + 40, 3) * 0.7 + turn(x, 7) * 0.4) * (high / 4.4)),
  )
  return Array.from({ length: high }, (_, row) => {
    const y = high - 1 - row
    return top
      .map((up, x) => {
        const deep = up - 1 - y
        if (deep < 0) return '.'
        if (deep < 3) return deep < 2 ? 'c' : 's'
        return (x + y) % 2 || (deep > DOTS && y % 2) ? '.' : 'p'
      })
      .join('')
  })
}

type Pile = { size: 'middle' | 'small'; corner: 'left' | 'right' }

const PILED: (Pile | undefined)[] = [
  { size: 'middle', corner: 'left' },
  undefined,
  { size: 'middle', corner: 'right' },
  { size: 'small', corner: 'left' },
  undefined,
]

export const pileOf = (id: string) =>
  PILED[[...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % PILED.length]
