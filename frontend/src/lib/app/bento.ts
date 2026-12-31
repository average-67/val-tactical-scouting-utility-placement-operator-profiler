import { create } from 'zustand'
import { readStored, writeStored } from '@/lib/app/kept/storage'
import { ordered, reorderIn } from '@/lib/report/report-store'

export type Layout = { order?: string[]; turned?: string[] }

const saved = (): Record<string, Layout> => {
  try {
    const pages = JSON.parse(readStored('bento') ?? '{}')
    return pages && typeof pages === 'object' ? pages : {}
  } catch {
    return {}
  }
}

export const useBento = create<{ pages: Record<string, Layout> }>(() => ({ pages: saved() }))

const put = (page: string, layout?: Layout) => {
  const { [page]: _, ...others } = useBento.getState().pages
  const pages = layout ? { ...others, [page]: layout } : others
  writeStored('bento', JSON.stringify(pages))
  useBento.setState({ pages })
}
const now = (page: string) => useBento.getState().pages[page] ?? {}

export const inOrder = (ids: string[], layout?: Layout) => ordered(ids, layout?.order)

export const moveTile = (page: string, ids: string[], id: string, target: string) =>
  put(page, { ...now(page), order: reorderIn(now(page).order, ids, id, target) })

export const turnTile = (page: string, id: string) => {
  const { turned = [], ...rest } = now(page)
  put(page, {
    ...rest,
    turned: turned.includes(id) ? turned.filter((t) => t !== id) : [...turned, id],
  })
}

export const resetTiles = (page: string) => put(page)
