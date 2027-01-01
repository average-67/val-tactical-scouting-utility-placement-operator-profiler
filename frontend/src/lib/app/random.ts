export const between = ([a, b]: number[]) => a + Math.random() * (b - a)

export function noise(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}
