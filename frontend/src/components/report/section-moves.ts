import { type Group, dropSection, moveAcross, moveBy } from '@/lib/report/report-store'

export type PageLists = { cover: string[]; later: string[] }

export const groupName = (g: Group) => (g === 'cover' ? 'Cover page' : 'Later pages')

export function placeMessage(title: string, lists: PageLists, id: string) {
  const g: Group = lists.cover.includes(id) ? 'cover' : 'later'
  return `${title}: ${groupName(g)}, ${lists[g].indexOf(id) + 1} of ${lists[g].length}.`
}

type Step = { id: string; group: Group; own: boolean; by: number }

export const stepLists = (lists: PageLists, { id, group, own, by }: Step) =>
  own ? moveAcross(lists, id, by) : { ...lists, [group]: moveBy(lists[group], id, by) }

export type SectionDrop = { say: string; lists?: PageLists }

type Drop = { id: string; overId: string | undefined; own: boolean; title: string }

export function planSectionDrop(lists: PageLists, { id, overId, own, title }: Drop): SectionDrop {
  if (overId === undefined || overId === id) return { say: `${title} stays where it was.` }
  const next = dropSection(lists, id, overId, own)
  if (next === lists)
    return {
      say: `${title} stays on its page: only your own blocks move between the cover and the later pages.`,
    }
  return { say: placeMessage(title, next, id), lists: next }
}
