import { cardOf } from '@/lib/app/tips/tips'
import {
  ChartKind,
  FEWER,
  isLabel,
  listed,
  rowsOf,
  type TipCard,
  type TipData,
  type TipRow,
} from '@/lib/stats/tip'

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

const saysNumbers = (seen: string, { value = '', league }: Pick<TipRow, 'value' | 'league'>) =>
  (!value || says(seen, value)) && (!league?.value || says(seen.replace(value, ' '), league.value))

function withoutBars(card: TipCard, spot: Element, seen: string): TipCard {
  const { title, chart, rows = [] } = card
  if (chart?.kind !== ChartKind.bars) return card
  const sides = chart.bars.filter((bar) => bar.value)
  const printed = sides.length
    ? sides.every((bar) => says(seen, bar.value!))
    : saysNumbers(seen, card)
  if (!printed && !spot.querySelector('[data-bar]')) return card
  return { ...card, chart: undefined, rows: [...rowsOf({ title, chart }), ...rows] }
}

function withoutNumbers(card: TipCard, seen: string): TipCard {
  const { league, rows, total, count } = card
  const sampled = rows?.every((row) => row.value && row.note && saysNumbers(seen, row))
  return {
    ...card,
    ...(sampled && { rows: rows!.map(({ value: _own, league: _theirs, ...row }) => row) }),
    ...(total?.value && says(seen, total.value) && { total: undefined }),
    ...(count && says(seen, count) && { count: undefined }),
    ...(saysNumbers(seen, card) && {
      value: undefined,
      league: league && { ...league, value: undefined },
    }),
  }
}

function headOf(at: Element | null): string {
  const box = at?.closest('section, article, li, .tile')
  if (!box) return ''
  const head = box.querySelector('h2, h3')
  return head ? seenText(head) : headOf(box.parentElement)
}

function onlyNew(card: TipCard, at: Element): TipData | undefined {
  const spot = at.hasChildNodes() ? at : (at.parentElement ?? at)
  const seen = seenText(spot)
  const head = plain(headOf(spot))
  const { sub: under, ...rest } = withoutNumbers(withoutBars(card, spot, seen), seen)
  const sub = under && !says(seen, under) && plain(under) !== head ? under : undefined
  const left = { ...rest, sub }
  const { title, league, count, few } = left
  const names = (sub ? `${title}, ${sub}` : title).split(', ')
  const label = !league?.value && isLabel({ ...left, league: undefined, count: undefined })
  if (!label || !names.every((name) => says(seen, name) || plain(name) === head)) return left
  const theirs = league?.count && `${league.who ?? 'league'} ${league.count}`
  return listed(count, count && few && FEWER, theirs) || left.keys
}

export function tipAt(at: Tipped, byKeys = false): TipData | undefined {
  const card = cardOf(at)
  if (!card) return at.dataset.tip ?? at.dataset.count
  const { rows = [], parts = [] } = card
  return onlyNew(byKeys ? { ...card, rows: [...rows, ...parts] } : card, at)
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

const COVER = '.go-whole, .call-link, .row-pick'

export const isCover = (target: EventTarget | null) =>
  target instanceof Element && target.matches(COVER)

export function underPointer({ target, clientX, clientY }: PointerEvent) {
  if (!isCover(target)) return target
  const under = document.elementsFromPoint?.(clientX, clientY).find((el) => !isCover(el))
  return under && pickTip(under) ? under : target
}

export function pickTip(target: EventTarget | null) {
  if (!(target instanceof Element)) return null
  const pictured = target.matches(PICTURE_LINK) ? target.querySelector(TIPPED) : null
  const at = innermost(pictured ?? target)
  const trigger = target.closest('[aria-haspopup][data-state]')
  return at && trigger && trigger !== at && at.contains(trigger) ? null : at
}
