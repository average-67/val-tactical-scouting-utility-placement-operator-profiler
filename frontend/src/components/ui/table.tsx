import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

type TableProps = ComponentProps<'table'> & { label?: string }

function Table({ className, label, ...props }: TableProps) {
  return (
    <div
      {...(label && { role: 'region', 'aria-label': label, tabIndex: 0 })}
      className="overflow-x-auto rounded-md border focus-visible:outline-2 focus-visible:outline-ring"
    >
      <table
        data-slot="table"
        className={cn('w-full border-separate border-spacing-0 text-center', className)}
        {...props}
      />
    </div>
  )
}

function TableHeader(props: ComponentProps<'thead'>) {
  return <thead data-slot="table-header" {...props} />
}

function TableBody(props: ComponentProps<'tbody'>) {
  return <tbody data-slot="table-body" {...props} />
}

function TableRow(props: ComponentProps<'tr'>) {
  return <tr data-slot="table-row" {...props} />
}

function TableHead(props: ComponentProps<'th'>) {
  return <th data-slot="table-head" {...props} />
}

function TableCell(props: ComponentProps<'td'>) {
  return <td data-slot="table-cell" {...props} />
}

export { Table, TableBody, TableCell, TableHead, TableHeader, TableRow }
