import { useState } from 'react'

export function useTop<T>(items: T[], limit = 10) {
  const [all, setAll] = useState(false)
  return {
    rows: all ? items : items.slice(0, limit),
    toggle:
      items.length > limit ? (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-3 text-label text-accent-text hover:underline min-h-6 pointer-coarse:min-h-11"
        >
          {all ? 'Show fewer' : `Show all ${items.length}`}
        </button>
      ) : null,
  }
}
