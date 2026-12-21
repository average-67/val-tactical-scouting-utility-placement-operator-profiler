import { Link } from '@tanstack/react-router'
import { LOOKOUT_REPO, REPO } from '@/lib/text/notices'
import { FooterWord } from './footer-word'
import { ScopeMark } from './scope-mark'

type FooterLink = {
  mark?: boolean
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
      { label: 'Report an issue', href: `${REPO}/issues/new/choose` },
    ],
  },
  {
    title: 'Also by us',
    links: [{ label: 'Lookout, for League of Legends', href: LOOKOUT_REPO, mark: true }],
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

function FooterLinkItem({ label, to, href, mark }: FooterLink) {
  return to ? (
    <Link to={to} className={LINK}>
      {label}
    </Link>
  ) : (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={mark ? `${LINK} flex items-start gap-2` : LINK}
    >
      {mark && <ScopeMark letter="l" size={28} className="text-foreground" />}
      {label}
    </a>
  )
}

export function SiteFooter() {
  return (
    <footer className="dark-panel relative isolate overflow-hidden border-t border-border bg-card px-6 pt-[clamp(96px,13vw,190px)] pb-6 lg:px-10 print:hidden">
      <FooterWord />
      <div className="mx-auto grid max-w-[1300px] gap-10 md:grid-cols-3 lg:grid-cols-[1.4fr_repeat(5,1fr)]">
        <div>
          <div className="flex items-center gap-2.5 text-[18px] font-semibold">
            <ScopeMark size={32} />
            Vantage
          </div>
          <p className="mt-2 text-label text-faint">VALORANT scouting for esports coaches.</p>
          <a
            href="https://github.com/average-67"
            target="_blank"
            rel="noreferrer"
            className="group mt-5 inline-flex items-center gap-3 rounded-lg border border-border bg-raised py-2 pr-4 pl-2 hover:border-brand"
          >
            <img src="/logo-val.png" alt="" className="logo-dark size-9 object-contain" />
            <img src="/logo-val-light.png" alt="" className="logo-light size-9 object-contain" />
            <span className="leading-tight">
              <span className="block font-mono text-caption text-faint uppercase">Built by</span>
              <span className="block text-label font-semibold group-hover:text-brand-2">
                average-67
              </span>
            </span>
          </a>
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
      <div className="mx-auto mt-14 flex max-w-[1300px] flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-dashed border-border pt-5 pr-14 font-mono text-caption text-faint uppercase">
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
