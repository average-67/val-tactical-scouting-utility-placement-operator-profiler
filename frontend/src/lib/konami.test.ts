import { describe, expect, it } from 'vitest'
import { konamiStep, typingIn } from './konami'

const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']
const run = (keys: string[]) => keys.reduce(konamiStep, 0)

describe('konamiStep', () => {
  it('completes the full code, B and A in any case', () => {
    expect(run(CODE)).toBe(10)
    expect(run([...CODE.slice(0, 8), 'B', 'A'])).toBe(10)
  })

  it('resets on a wrong key, to one when it is ArrowUp', () => {
    expect(run([...CODE.slice(0, 5), 'x'])).toBe(0)
    expect(run([...CODE.slice(0, 5), 'ArrowUp'])).toBe(1)
  })

  it('keeps two after an extra ArrowUp, so up, up, up, down, down, … still completes', () => {
    expect(run(['ArrowUp', 'ArrowUp', 'ArrowUp'])).toBe(2)
    expect(run(['ArrowUp', ...CODE])).toBe(10)
  })
})

describe('typingIn', () => {
  it('rejects inputs and editable text, not the page', () => {
    document.body.innerHTML = '<input><textarea></textarea><select></select><div contenteditable><p></p></div><div contenteditable="false"></div><button></button>'
    const [input, area, select, editable, off, button] = [...document.body.children]
    for (const el of [input, area, select, editable, editable.firstElementChild!]) expect(typingIn(el)).toBe(true)
    for (const el of [off, button, document.body]) expect(typingIn(el)).toBe(false)
  })
})
