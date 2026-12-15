let last: string | undefined

export const lastHeading = () => last

export const rememberHeading = (text?: string) => {
  last = text
}
