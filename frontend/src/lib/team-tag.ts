/**
 * A short tag for a team the API gives no tag for: the first letter of each word with the word's digits kept,
 * 2 to 4 characters ("Cloud9 Kia" → "C9K", "Team Liquid Alienware" → "TLA", "100 Thieves" → "100T").
 * A one-word name gives its first three letters.
 */
export function teamTag(name: string): string {
  const words = name.split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase()
  const tag = words.map((w) => (/^\d+$/.test(w) ? w : w[0] + w.slice(1).replace(/\D/g, ''))).join('').toUpperCase()
  return tag.slice(0, 4)
}
