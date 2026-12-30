import { cardOf } from '@/lib/app/tips'
import type { TipData } from '@/lib/stats/tip'

export type Tipped = HTMLElement | SVGElement

const TIPPED = '[data-tip], [data-count]'
const UNSEEN = '.sr-only, .count, [hidden]'
const PICTURE_LINK = '.go-picture:not(.go-whole)'

export const tipAt = (at: Tipped): TipData | undefined =>
  cardOf(at) ?? at.dataset.tip ?? at.dataset.count

const seenText = (el: Element): string =>
  el.matches(UNSEEN) || el.checkVisibility?.() === false
    ? ' '
    : [...el.childNodes]
        .map((node) =>
          node instanceof Element
            ? ` ${seenText(node)} `
            : node.nodeType === Node.TEXT_NODE
              ? node.textContent
              : '',
        )
        .join('')

const readBeside = (at: Element) => {
  const near = at.parentElement?.parentElement ?? at.parentElement
  return near ? seenText(near) : ''
}

const plain = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase()

function says(text: string, words: string) {
  const asked = plain(words).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![\\p{L}\\p{N}])${asked}(?![\\p{L}\\p{N}])`, 'u').test(plain(text))
}

function innermost(from: Element | null): Tipped | null {
  const at = from?.closest<Tipped>(TIPPED)
  if (!at) return null
  const { tip, count } = at.dataset
  if (!tip) {
    if (!count) return innermost(at.parentElement)
    const row = at.parentElement?.closest<Tipped>('[data-tip]')
    return row?.dataset.tip?.includes(count) ? innermost(row) : at
  }
  const card = cardOf(at)
  if (!card?.quiet) return at
  const outer = innermost(at.parentElement)
  if (outer && says(outer.dataset.tip ?? '', card.title)) return outer
  return says(readBeside(at), card.title) ? outer : at
}

export function inOneTile(a: Element, b: Element) {
  const tile = a.closest('.tile')
  return !!tile && tile === b.closest('.tile')
}

export function pickTip(target: EventTarget | null) {
  if (!(target instanceof Element)) return null
  const pictured = target.matches(PICTURE_LINK) ? target.querySelector(TIPPED) : null
  const at = innermost(pictured ?? target)
  const trigger = target.closest('[aria-haspopup][data-state]')
  return at && trigger && trigger !== at && at.contains(trigger) ? null : at
}
