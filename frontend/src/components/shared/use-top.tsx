import { Button } from '@/components/ui/button'
import { useKept } from '@/hooks/use-kept'

export function useTop<T>(name: string, items: T[], limit = 10) {
  const [all, setAll] = useKept(`all ${name}`, false)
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
