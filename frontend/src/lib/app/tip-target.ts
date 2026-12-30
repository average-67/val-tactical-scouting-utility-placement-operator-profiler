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

const plain = (text: string) =>
  text
    .replace(/[,.:;]?(\s+|$)/g, ' ')
    .trim()
    .toLowerCase()

function says(text: string, words: string) {
  const asked = plain(words).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![\\p{L}\\p{N}])${asked}(?![\\p{L}\\p{N}])`, 'u').test(plain(text))
}

function withoutBar(card: TipCard, spot: Element, seen: string): TipCard {
  const { title, chart, rows = [] } = card
  if (chart?.kind !== ChartKind.bars || !spot.querySelector('[data-bar]')) return card
  if (chart.bars.some((bar) => bar.value && !says(seen, bar.value))) return card
  const samples = rowsOf({ title, chart }).flatMap(({ value: _printed, ...row }) =>
    row.note ? row : [],
  )
  return { ...card, chart: undefined, rows: [...samples, ...rows] }
}

function withoutNumbers(card: TipCard, seen: string): TipCard {
  const { value = '', league, chart } = card
  if (value && !says(seen, value)) return card
  if (league?.value && (chart || !says(seen.replace(value, ' '), league.value))) return card
  return { ...card, value: undefined, league: league && { ...league, value: undefined } }
}

function onlyNew(card: TipCard, at: Element): TipData | undefined {
  const spot = at.hasChildNodes() ? at : (at.parentElement ?? at)
  const seen = seenText(spot)
  const left = withoutNumbers(withoutBar(card, spot, seen), seen)
  const { title, sub, league, count } = left
  const names = (sub ? `${title}, ${sub}` : title).split(', ')
  const label = !league?.value && isLabel({ ...left, league: undefined, count: undefined })
  if (!label || !names.every((name) => says(seen, name))) return left
  const theirs = league?.count && `${league.who ?? 'league'} ${league.count}`
  return [count, theirs].filter(Boolean).join(', ') || undefined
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
