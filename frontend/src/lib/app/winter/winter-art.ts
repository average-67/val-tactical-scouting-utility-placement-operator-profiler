export const FINE = 3

export type Fills = Record<string, string>
type Part = { ink: string; d: string }

export const SNOW: Fills = {
  c: 'var(--snow-cap)',
  w: 'var(--snow-body)',
  s: 'var(--snow-shade)',
  k: 'var(--snow-ink)',
  g: 'var(--snow-pine)',
  d: 'color-mix(in oklab, var(--snow-pine) 70%, var(--snow-ink))',
  a: 'var(--brand)',
}

export type Look = 'left' | 'ahead' | 'right'

const FACE: Record<Look, string[]> = {
  left: ['.wkkwwkkwwww.', '.wkkwwkkwwws.', '.wwwwaawwwws.', '.wwwwwwwwwss.'],
  ahead: ['.wwwkkwwkkww.', '.wwwkkwwkkws.', '.wwwwwaawwws.', '.wwwwwwwwwss.'],
  right: ['.wwwwwkkwwkk.', '.wwwwwkkwwkk.', '.wwwwwwwaaws.', '.wwwwwwwwwss.'],
}

export const snowman = (look: Look) => [
  '...wwwwwww...',
  '..wwwwwwwww..',
  '.wwwwwwwwwww.',
  '.wwwwwwwwwww.',
  ...FACE[look],
  '..aaaaaaaaa..',
  'g.wwwwwwaas.g',
  '.gwwwkwwwaag.',
  '.wwwwwwwwaas.',
  '.wwwwkwwwwss.',
  '.wwwwwwwwwss.',
  '..wwwwwwsss..',
]

export const PENGUIN = [
  '....ggggg....',
  '...sggggggg..',
  '..sggggggggg.',
  '..gwwwgwwwg..',
  '..gwkwwwkwg..',
  '..gwkwawkwg..',
  '..gwwwawwwg..',
  '..aaaaaaaaa..',
  '.sgwwwwwaaggg',
  'sgwwwwwwwwggg',
  'g.wwwwwwwws.g',
  '..gwwwwwwsg..',
  '..ggwwwwsgg..',
  '...aaa.aaa...',
]

export const HANDS_UP = [
  'g...ggggg...g',
  'gg.sgggggg.gg',
  '.gsggggggggg.',
  ...PENGUIN.slice(3, 8),
  '..gwwwwwaag..',
  '..gwwwwwwwg..',
  '..gwwwwwwsg..',
  ...PENGUIN.slice(11),
]

export const CHICK = [
  '..sgggg..',
  '.sgggggg.',
  '.gwwgwwg.',
  '.gkwawkg.',
  '.gwwwwwg.',
  'sgaaaaagg',
  '.gwwwwwg.',
  '..aa.aa..',
]

export const SLIDING = [
  '............gggg..',
  '...........gggggg.',
  '....gggggggggwkgg.',
  'a.gggssssgggaawwaa',
  'aagggggggggwaawww.',
  '..ggwwwwwwwwaawg..',
  '....wwwwwwwwwa....',
]

export const HEAD_ROWS = 8

export const STAR = ['..a..', 'aawaa', '.aaa.', '.a.a.']

export const PINE = [
  '......w......',
  '.....wws.....',
  '....wwgss....',
  '...wggggds...',
  '.....ddd.....',
  '....wwgdd....',
  '...wwggdds...',
  '..wggggdddd..',
  '....ddddd....',
  '...wwggddd...',
  '..wwgggdddd..',
  '.wggggggdddd.',
  'wwggggggddddd',
  '.....ddd.....',
  '.....ddd.....',
]

export function parts(rows: readonly string[]): Part[] {
  const found = new Map<string, string>()
  rows.forEach((row, y) =>
    [...row].forEach((ink, x) => {
      if (ink !== '.') found.set(ink, `${found.get(ink) ?? ''}M${x} ${y}h1v1h-1z`)
    }),
  )
  return [...found].map(([ink, d]) => ({ ink, d }))
}
