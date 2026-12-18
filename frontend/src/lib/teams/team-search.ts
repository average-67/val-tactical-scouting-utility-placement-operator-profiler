const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const wordsOf = (text: string) =>
  fold(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)

const inOrder = (token: string, word: string) => {
  let at = 0
  for (const ch of word) if (ch === token[at]) at++
  return at === token.length
}

const oneEditApart = (a: string, b: string) => {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  let j = 0
  let edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++
      j++
      continue
    }
    if (++edits > 1) return false
    if (a.length >= b.length) i++
    if (b.length >= a.length) j++
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}

const near = (token: string, word: string) =>
  word.includes(token) ||
  (token.length > 1 && token[0] === word[0] && inOrder(token, word)) ||
  (token.length > 3 && oneEditApart(token, word.slice(0, token.length)))

function rankOf(tokens: string[], texts: string[]) {
  const whole = fold(texts.join(' '))
  if (tokens.every((t) => whole.includes(t))) return 0
  const words = texts.flatMap(wordsOf)
  return tokens.every((t) => words.some((w) => near(t, w))) ? 1 : undefined
}

export function searchTeams<T>(items: T[], query: string, textsOf: (item: T) => string[]): T[] {
  const tokens = wordsOf(query)
  if (tokens.length === 0) return items
  return items
    .flatMap((item) => {
      const rank = rankOf(tokens, textsOf(item))
      return rank === undefined ? [] : [{ item, rank }]
    })
    .sort((a, b) => a.rank - b.rank)
    .map((r) => r.item)
}
