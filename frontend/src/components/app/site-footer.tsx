import { Link } from '@tanstack/react-router'
import { REPO } from '@/lib/text/notices'
import { ScopeMark } from './scope-mark'

type FooterLink = {
  label: string
  to?: '/about' | '/accuracy' | '/terms' | '/privacy'
  href?: string
}

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Vantage',
    links: [
      { label: 'About', to: '/about' },
      { label: 'Accuracy', to: '/accuracy' },
    ],
  },
  {
    title: 'Open source',
    links: [
      { label: 'Source code', href: REPO },
      { label: 'MIT licence', href: `${REPO}/blob/main/LICENSE` },
      { label: 'Report an issue', href: `${REPO}/issues` },
    ],
  },
  {
    title: 'Team',
    links: [
      { label: 'average-67', href: 'https://github.com/average-67' },
      { label: 'bury7', href: 'https://github.com/bury7' },
      { label: 'zdtexus', href: 'https://github.com/zdtexus' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Terms', to: '/terms' },
      { label: 'Privacy', to: '/privacy' },
    ],
  },
]

const LINK = 'text-muted-foreground hover:text-foreground'

function FooterLinkItem({ label, to, href }: FooterLink) {
  return to ? (
    <Link to={to} className={LINK}>
      {label}
    </Link>
  ) : (
    <a href={href} target="_blank" rel="noreferrer" className={LINK}>
      {label}
    </a>
  )
}

const TILE = 'grid size-12 place-items-center rounded-md border border-border bg-raised'

export function SiteFooter() {
  return (
    <footer className="relative isolate overflow-hidden border-t border-border px-6 pt-16 pb-6 lg:px-10 print:hidden">
      <span
        aria-hidden
        className="pointer-events-none absolute -top-[0.18em] left-1/2 -z-10 -translate-x-1/2 font-mono text-[clamp(96px,18vw,260px)] leading-none font-bold tracking-tight whitespace-nowrap text-foreground opacity-[0.04] select-none"
      >
        VANTAGE
      </span>
      <div className="mx-auto grid max-w-[1300px] gap-10 md:grid-cols-[1.2fr_repeat(4,1fr)]">
        <div>
          <div className="flex items-center gap-2.5 text-[18px] font-semibold">
            <ScopeMark size={32} />
            Vantage
          </div>
          <p className="mt-2 text-label text-faint">VALORANT scouting for esports coaches.</p>
          <div className="mt-5 flex gap-2">
            <span className={TILE}>
              <ScopeMark size={32} />
            </span>
            <span className={TILE}>
              <img
                src="/logo-val.png"
                alt="average-67"
                className="logo-dark size-8 object-contain"
              />
              <img
                src="/logo-val-light.png"
                alt="average-67"
                className="logo-light size-8 object-contain"
              />
            </span>
          </div>
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="font-mono text-label text-faint uppercase">{c.title}</p>
            <ul className="mt-3 space-y-2 text-label">
              {c.links.map((l) => (
                <li key={l.label}>
                  <FooterLinkItem {...l} />
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="mx-auto mt-12 flex max-w-[1300px] flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-dashed border-border pt-5 pr-14 font-mono text-caption text-faint uppercase">
        <span>© 2026 average-67</span>
        <span>Open source · MIT licence</span>
        <span className="flex gap-2">
          <Link to="/terms" className="hover:text-foreground">
            Terms
          </Link>
          |
          <Link to="/privacy" className="hover:text-foreground">
            Privacy
          </Link>
        </span>
      </div>
    </footer>
  )
}
