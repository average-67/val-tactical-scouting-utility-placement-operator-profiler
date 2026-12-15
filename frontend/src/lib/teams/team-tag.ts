export function teamTag(name: string): string {
  const words = name
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase()
  const tag = words
    .map((w) => (/^\d+$/.test(w) ? w : w[0] + w.slice(1).replace(/\D/g, '')))
    .join('')
    .toUpperCase()
  return tag.slice(0, 4)
}
