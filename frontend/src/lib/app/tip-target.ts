import { cardOf } from '@/lib/app/tips'
import { ChartKind, isLabel, rowsOf, type TipCard, type TipData } from '@/lib/stats/tip'

export type Tipped = HTMLElement | SVGElement

const TIPPED = '[data-tip], [data-count]'
const UNSEEN = '.sr-only, .count, [hidden]'
const PICTURE_LINK = '.go-picture:not(.go-whole)'

const isUnseen = (el: Element) =>
  el.matches(UNSEEN) ||
  (el.checkVisibility?.() === false && getComputedStyle(el).display !== 'contents')

const seenText = (el: Element): string =>
  isUnseen(el)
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

function onlyNew(card: TipCard, at: Element): TipData {
  const spot = at.hasChildNodes() ? at : (at.parentElement ?? at)
  const seen = seenText(spot)
  const printed = (words?: string) => !words || says(seen, words)
  const { title, value, league, chart, rows = [] } = card
  const bars = chart?.kind === ChartKind.bars ? chart.bars : undefined
  const drawn = !!spot.querySelector('[data-bar]') && bars?.every((bar) => printed(bar.value))
  const samples = rowsOf({ title, chart }).flatMap(({ value: _printed, ...row }) =>
    row.note ? row : [],
  )
  const read = !!value && printed(value) && printed(league?.value)
  const left: TipCard = {
    ...card,
    ...(drawn && { chart: undefined, rows: [...samples, ...rows] }),
    ...(read && { value: undefined, league: league?.count ? { count: league.count } : undefined }),
  }
  const only = isLabel({ ...left, count: undefined }) && printed(title)
  return only && left.count ? left.count : left
}

export function tipAt(at: Tipped): TipData | undefined {
  const card = cardOf(at)
  return card ? onlyNew(card, at) : (at.dataset.tip ?? at.dataset.count)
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
