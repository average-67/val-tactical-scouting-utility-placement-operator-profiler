const LIST = new Intl.ListFormat('en-GB')

export const NoDetail = ({ names }: { names: string[] }) =>
  names.length > 0 && (
    <p className="mt-4 text-label text-muted-foreground">
      No round detail for {LIST.format(names)}, so not counted here.
    </p>
  )
