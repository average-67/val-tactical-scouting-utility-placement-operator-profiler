import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('keeps the safe palette and higher contrast inside the dark call box', () => {
  const css = readFileSync('src/styles/index.css', 'utf8')
  expect(css).toMatch(/html\[data-palette="safe"\] \.stage \{[^}]*--side-1/)
  expect(css).toContain('html[data-contrast="more"] .stage { --ink-9')
  expect(css).toContain('html .stage { --ink-9')
})
