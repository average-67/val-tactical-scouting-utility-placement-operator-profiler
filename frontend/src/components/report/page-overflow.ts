import { useEffect, useState, type RefObject } from 'react'

const MM = 96 / 25.4
const PAGE_H = (297 - 42) * MM
const PAGE_W = (210 - 30) * MM
const EDIT_STRIP = 18

export function usePageOverflow(layout: RefObject<HTMLDivElement | null>, editing: boolean) {
  const [pages, setPages] = useState<{ name: string; mm: number }[]>([])
  useEffect(() => {
    const paper = layout.current?.querySelector<HTMLElement>('.paper')
    if (!editing || !paper) return
    const check = () =>
      setPages((cur) => {
        const next = measurePages(paper)
        return JSON.stringify(next) === JSON.stringify(cur) ? cur : next
      })
    const ro = new ResizeObserver(check)
    ro.observe(paper)
    check()
    return () => ro.disconnect()
  }, [layout, editing])
  return editing ? pages : []
}

function measurePages(paper: HTMLElement) {
  const cs = getComputedStyle(paper)
  if (
    Math.abs(
      paper.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - PAGE_W,
    ) >
    PAGE_W * 0.05
  )
    return []
  const skipped = (el: Element) =>
    [...el.querySelectorAll('.no-print, .ed-sec.ed-off')]
      .filter(
        (x) =>
          !x.parentElement?.closest('.no-print, .ed-sec.ed-off') ||
          !el.contains(x.parentElement.closest('.no-print, .ed-sec.ed-off')),
      )
      .filter(
        (x) =>
          x.matches('.ed-add') ||
          (getComputedStyle(x).position !== 'absolute' &&
            getComputedStyle(x.parentElement!).display === 'block'),
      )
      .reduce((h, x) => h + x.getBoundingClientRect().height, 0) +
    [...el.querySelectorAll('.rp-grid')].reduce(
      (h, g) =>
        h +
        EDIT_STRIP *
          new Set(
            [...g.querySelectorAll<HTMLElement>(':scope > .ed-corner')].map((t) => t.offsetTop),
          ).size,
      0,
    )
  const chunks: { name: string; els: Element[] }[] = []
  const cover = paper.querySelector('.rp-cover')
  if (cover) chunks.push({ name: 'Cover page', els: [cover] })
  for (const sec of paper.querySelectorAll(':scope > .ed-sec:not(.ed-off)')) {
    if (chunks.length < 2 || sec.querySelector(':scope > .rp-page'))
      chunks.push({ name: `Page ${chunks.length + 1}`, els: [] })
    chunks.at(-1)!.els.push(sec)
  }
  return chunks.flatMap(({ name, els }) => {
    if (!els.length) return []
    const h =
      els.at(-1)!.getBoundingClientRect().bottom -
      els[0].getBoundingClientRect().top -
      els.reduce((t, e) => t + skipped(e), 0)
    return h > PAGE_H ? [{ name, mm: Math.ceil((h - PAGE_H) / MM) }] : []
  })
}
