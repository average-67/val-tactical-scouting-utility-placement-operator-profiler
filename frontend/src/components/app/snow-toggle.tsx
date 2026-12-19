import { Snowflake } from 'lucide-react'
import { Tip } from '@/components/shared/hint'
import { useSnow } from '@/lib/app/theme'
import { Button } from '@/components/ui/button'

export function SnowToggle() {
  const { snow, setSnow } = useSnow()
  const label = snow ? 'Turn off snow' : 'Turn on snow'
  return (
    <Tip tip={label}>
      <Button
        aria-label={label}
        aria-pressed={snow}
        variant="ghost"
        size="icon"
        className="text-muted-foreground hover:text-foreground aria-pressed:text-foreground"
        onClick={() => setSnow(!snow)}
      >
        <Snowflake className={snow ? 'size-4' : 'size-4 opacity-50'} />
      </Button>
    </Tip>
  )
}
