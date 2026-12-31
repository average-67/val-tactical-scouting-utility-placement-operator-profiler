import { useIsFetching } from '@tanstack/react-query'

const OWN_FADE = /^\/api\/draft\/|\/history$|\/(replay|review)\//

export const useSettling = () =>
  useIsFetching({
    predicate: (q) =>
      !OWN_FADE.test(String(q.queryKey[0])) &&
      q.observers.some((o) => !o.options.meta?.ownFade && o.getCurrentResult().isPlaceholderData),
  }) > 0
