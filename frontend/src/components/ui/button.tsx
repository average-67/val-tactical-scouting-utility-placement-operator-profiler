import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const off = 'disabled:border-transparent disabled:bg-track disabled:text-muted-foreground'

const variants = {
  default: `bg-primary text-primary-foreground not-disabled:hover:opacity-90 ${off}`,
  outline: `border border-border bg-card not-disabled:hover:border-brand ${off}`,
  secondary: `bg-raised not-disabled:hover:bg-accent-tint ${off}`,
  ghost: 'not-disabled:hover:bg-accent-tint disabled:text-faint',
  link: 'text-accent-text underline underline-offset-2 disabled:text-faint',
}

const sizes = {
  default: '',
  touch: 'inline-flex min-h-11 items-center px-3 py-1.5 text-label font-medium',
  icon: 'grid size-8 place-items-center',
}

type Variant = { variant?: keyof typeof variants; size?: keyof typeof sizes }

function buttonVariants({ variant = 'default', size = 'default' }: Variant = {}) {
  return cn(
    'rounded-md focus-visible:outline-2 focus-visible:outline-ring',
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
