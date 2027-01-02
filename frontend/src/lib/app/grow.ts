export const rem = (px: number) => `${px / 16}rem`

export const grown = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1

export function ungrown({ x, y, width, height }: DOMRect) {
  const by = grown()
  return new DOMRect(x / by, y / by, width / by, height / by)
}
