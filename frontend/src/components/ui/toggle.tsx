import { Toggle as TogglePrimitive } from 'radix-ui'
import type { ComponentProps } from 'react'

function Toggle(props: ComponentProps<typeof TogglePrimitive.Root>) {
  return <TogglePrimitive.Root data-slot="toggle" {...props} />
}

export { Toggle }
