const OVERVIEW_FAILED = 'Their overview could not load. Try again in a moment.'
const NO_MAPS = 'No map to show: they have no maps in this window.'

export const noMapWhy = (overview: { isError: boolean; data?: { status: number } }) =>
  overview.isError || (overview.data && overview.data.status !== 200) ? OVERVIEW_FAILED : NO_MAPS
