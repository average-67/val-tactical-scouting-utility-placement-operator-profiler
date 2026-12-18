let last: string | undefined

export const lastHeading = () => last

export const rememberHeading = (text?: string) => {
  last = text
}

let lastSlug: string | undefined

export const lastTeam = () => lastSlug

export const rememberTeam = (slug?: string) => {
  if (slug) lastSlug = slug
}
