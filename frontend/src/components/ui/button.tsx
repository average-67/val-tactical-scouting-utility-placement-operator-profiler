import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const variants = {
  default: 'bg-primary text-primary-foreground hover:opacity-90',
  outline: 'border border-border bg-card hover:border-brand',
  secondary: 'bg-raised hover:bg-accent-tint',
  ghost: 'hover:bg-accent-tint',
  link: 'text-accent-text hover:underline',
}

const sizes = {
  default: '',
  touch: 'inline-flex min-h-11 items-center px-3 py-1.5 text-label font-medium',
  icon: 'grid size-8 place-items-center',
}

type Variant = { variant?: keyof typeof variants; size?: keyof typeof sizes }

function buttonVariants({ variant = 'default', size = 'default' }: Variant = {}) {
  return cn(
    'rounded-md focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50',
    variants[variant],
    sizes[size],
  )
}

function Button({
  className,
  variant,
  size,
  type = 'button',
  ...props
}: ComponentProps<'button'> & Variant) {
  return (
    <button
      data-slot="button"
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}

export { Button, buttonVariants }
