import { useState } from 'react'
import { Button } from '@/components/ui/button'

export function useTop<T>(items: T[], limit = 10) {
  const [all, setAll] = useState(false)
  return {
    rows: all ? items : items.slice(0, limit),
    toggle:
      items.length > limit ? (
        <Button variant="outline" size="touch" onClick={() => setAll(!all)} className="mt-3">
          {all ? 'Show fewer' : `Show all ${items.length}`}
        </Button>
      ) : null,
  }
}
