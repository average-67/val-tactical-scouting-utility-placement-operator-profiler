let saved = null
try {
  saved = localStorage.getItem('theme')
} catch {}
document.documentElement.dataset.theme =
  saved === 'dark' || (!saved && !matchMedia('(prefers-color-scheme: light)').matches)
    ? 'dark'
    : 'grey'
try {
  const access = JSON.parse(localStorage.getItem('access') ?? '{}') ?? {}
  const root = document.documentElement.dataset
  root.motion = access.still ? 'reduce' : ''
  root.size = access.size ?? 'normal'
  root.contrast = access.contrast ? 'more' : ''
  root.palette = access.safe ? 'safe' : ''
} catch {}
let pixels = 0
let scale = 1
const firefoxZoom = () => {
  const now = screen.width * screen.height * devicePixelRatio ** 2
  if (Math.abs(now / pixels - 1) > 0.02) scale = Math.max(1, devicePixelRatio)
  pixels = now
  return Math.min(1, devicePixelRatio / scale)
}
const fit = () => {
  const zoom = 'mozInnerScreenX' in window ? firefoxZoom() : 1
  const monitor = Math.min(screen.width / 1920, screen.height / 1080) * zoom
  const room = Math.min(innerWidth / 1700, innerHeight / 900)
  document.documentElement.style.setProperty('--grow', Math.max(1, Math.min(monitor, room)))
}
fit()
addEventListener('resize', fit)
screen.addEventListener?.('change', () => dispatchEvent(new Event('resize')))
