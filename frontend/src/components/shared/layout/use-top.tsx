import { Button } from '@/components/ui/button'
import { useKept } from '@/hooks/screen/use-kept'

export function useTop<T>(name: string, items: T[], limit = 10) {
  const [all, setAll] = useKept(`all ${name}`, false)
  const button = items.length > limit && (
    <Button variant="outline" size="touch" onClick={() => setAll(!all)}>
      {all ? 'Show fewer' : `Show all ${items.length}`}
    </Button>
  )
  return {
    rows: all ? items : items.slice(0, limit),
    button,
    toggle: button ? <div className="mt-3 flex justify-center">{button}</div> : null,
  }
}
