export type Logo = { light?: string; dark?: string }

export function indexLogos(files: Record<string, string>): Map<string, Logo> {
  const logos = new Map<string, Logo>()
  for (const [path, url] of Object.entries(files)) {
    const name = path.slice(path.lastIndexOf('/') + 1).replace(/\.\w+$/, '')
    const dark = name.endsWith('.dark')
    const slug = dark ? name.slice(0, -'.dark'.length) : name
    logos.set(slug, { ...logos.get(slug), [dark ? 'dark' : 'light']: url })
  }
  return logos
}

const LOGOS = indexLogos({
  ...import.meta.glob<string>('/src/assets/logos/*.{png,jpg,jpeg,webp,svg,gif}', {
    eager: true,
    import: 'default',
    query: '?url',
  }),
  ...(import.meta.env.DEV
    ? import.meta.glob<string>('/src/assets/logos-dev/*.{png,jpg,jpeg,webp,svg,gif}', {
        eager: true,
        import: 'default',
        query: '?url',
      })
    : {}),
})

export const teamLogo = (slug: string): Logo | undefined =>
  LOGOS.get(slug)?.light ? LOGOS.get(slug) : undefined
