import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

function Sidebar({ className, ...props }: ComponentProps<'aside'>) {
  return (
    <aside
      data-slot="sidebar"
      className={cn('flex flex-col gap-[14px] bg-card', className)}
      {...props}
    />
  )
}

function SidebarHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div data-slot="sidebar-header" className={cn('flex items-center', className)} {...props} />
  )
}

function SidebarContent({ className, ...props }: ComponentProps<'nav'>) {
  return <nav data-slot="sidebar-content" className={cn('space-y-[14px]', className)} {...props} />
}

function SidebarFooter({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="sidebar-footer" className={cn('mt-auto flex', className)} {...props} />
}

function SidebarGroup(props: ComponentProps<'div'>) {
  return <div data-slot="sidebar-group" {...props} />
}

function SidebarGroupLabel({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-group-label"
      className={cn('mb-1 px-2.5 font-label text-label font-medium text-faint', className)}
      {...props}
    />
  )
}

function SidebarMenu(props: ComponentProps<'ul'>) {
  return <ul data-slot="sidebar-menu" {...props} />
}

function SidebarMenuItem(props: ComponentProps<'li'>) {
  return <li data-slot="sidebar-menu-item" {...props} />
}

function SidebarMenuButton({
  asChild,
  className,
  ...props
}: ComponentProps<'button'> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      data-slot="sidebar-menu-button"
      className={cn(
        'nav-item flex w-full items-center gap-2 rounded-md px-2.5 py-[9px] font-label font-medium text-muted-foreground hover:text-foreground aria-[current=page]:bg-accent-tint aria-[current=page]:text-foreground',
        className,
      )}
      {...props}
    />
  )
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
}
