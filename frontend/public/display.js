let saved = null
try {
  saved = localStorage.getItem('theme')
} catch {}
document.documentElement.dataset.theme =
  saved ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
try {
  const access = JSON.parse(localStorage.getItem('access') ?? '{}') ?? {}
  const root = document.documentElement.dataset
  root.motion = access.still ? 'reduce' : ''
  root.size = access.size ?? 'normal'
  root.contrast = access.contrast ? 'more' : ''
  root.palette = access.safe ? 'safe' : ''
} catch {}
