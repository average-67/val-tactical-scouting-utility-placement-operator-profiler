export const FINE = 3

export type Fills = Record<string, string>
type Part = { ink: string; d: string }

export const SNOW: Fills = {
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
