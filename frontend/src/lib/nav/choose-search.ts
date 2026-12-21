import { isPage, type PageName } from './nav'
import { pageSearch } from './page-search'

const everyFilter = pageSearch(
  'window',
  'vs',
  'against',
  'map',
  'side',
  'player',
  'agent',
  'ability',
  'weapon',
)

// a chooser keeps the page's filters and the page to go back to
export const chooseSearch = (raw: Record<string, unknown>) => {
  const from = typeof raw.from === 'string' ? raw.from : undefined
  return {
    ...everyFilter(raw),
    ...(from && isPage(from.slice(1)) ? { from: from as `/${PageName}` } : {}),
  }
}

export const backPage = (from?: string) => (from ? (from.slice(1) as PageName) : undefined)
