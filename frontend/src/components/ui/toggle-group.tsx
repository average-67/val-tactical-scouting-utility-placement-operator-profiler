import { ToggleGroup as ToggleGroupPrimitive } from 'radix-ui'
import type { ComponentProps } from 'react'

function ToggleGroup(
  props: Omit<ToggleGroupPrimitive.ToggleGroupMultipleProps, 'type'> &
    Pick<ComponentProps<typeof ToggleGroupPrimitive.Root>, 'ref'>,
) {
  return (
    <ToggleGroupPrimitive.Root
      {...props}
      data-slot="toggle-group"
      type="multiple"
      role="group"
      rovingFocus={false}
    />
  )
}

function ToggleGroupItem(props: ComponentProps<typeof ToggleGroupPrimitive.Item>) {
  return <ToggleGroupPrimitive.Item data-slot="toggle-group-item" {...props} />
}

export { ToggleGroup, ToggleGroupItem }
