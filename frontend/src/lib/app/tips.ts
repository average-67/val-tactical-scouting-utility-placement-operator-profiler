import type { Ref } from 'react'
import { type TipCard, type TipData, tipText } from '@/lib/stats/tip'

const cards = new WeakMap<Element, TipCard>()

export const cardOf = (element: Element) => cards.get(element)

function give<T>(ref: Ref<T> | undefined, node: T | null) {
  if (typeof ref === 'function') return ref(node)
  if (ref) ref.current = node
}

/** Spread on any element: it then has a tooltip. A second ref of the element goes in here too. */
export function tipOn<T extends Element>(
  tip: TipData | undefined,
  ref?: Ref<T>,
): { 'data-tip'?: string; ref?: Ref<T> } {
  if (!tip) return { ref }
  if (typeof tip === 'string') return { 'data-tip': tip, ref }
  return {
    'data-tip': tipText(tip),
    ref: (node: T | null) => {
      if (!node) return
      cards.set(node, tip)
      const undo = give(ref, node)
      return () => {
        cards.delete(node)
        if (typeof undo === 'function') undo()
        else give(ref, null)
      }
    },
  }
}
