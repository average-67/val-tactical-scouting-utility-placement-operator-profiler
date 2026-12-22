import { useIsFetching } from '@tanstack/react-query'

/** True while the page still shows the answer of the filter before. */
export const useSettling = () =>
  useIsFetching({
    predicate: (q) => q.observers.some((o) => o.getCurrentResult().isPlaceholderData),
  }) > 0
