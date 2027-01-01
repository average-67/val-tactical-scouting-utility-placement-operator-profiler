import { Link } from '@tanstack/react-router'
import { useRouteTeam } from '@/hooks/data/use-teams'
import { APP } from '@/lib/game/app'
import { getSavedTeam } from '@/lib/nav/carry'
import { teamTarget } from '@/lib/nav/nav'
import { REPO } from '@/lib/text/notices'
import { FooterWord } from './footer-word'
import { ScopeMark } from '@/components/app/sidebar/scope-mark'
import { TeamMark } from '@/components/app/sidebar/team-mark'

type FooterLink = {
  mark?: boolean
  label: string
  to?: '/about' | '/accuracy' | '/terms' | '/privacy'
  href?: string
}

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: APP.name,
    links: [
      { label: 'About', to: '/about' },
      { label: 'Accuracy', to: '/accuracy' },
      { label: 'Terms', to: '/terms' },
      { label: 'Privacy', to: '/privacy' },
    ],
  },
  {
    title: 'Open source',
    links: [
      { label: 'Source code', href: REPO },
      { label: 'MIT licence', href: `${REPO}/blob/main/LICENSE` },
      { label: 'Report an issue', href: `${REPO}/issues/new` },
    ],
  },
  {
    title: 'Team',
    links: [
      { label: 'Artem Nizhyvenko', href: 'https://github.com/bury7' },
      { label: 'Vladyslav Chelyk', href: 'https://github.com/zdtexus' },
    ],
  },
  {
    title: 'Also by us',
    links: [{ label: APP.sibling.label, href: APP.sibling.site, mark: true }],
  },
]

const LINK = 'go text-muted-foreground'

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
      {mark && (
        <ScopeMark letter={APP.sibling.letter} size={32} live="hover" className="text-foreground" />
      )}
      {label}
    </a>
  )
}

export function SiteFooter() {
  const team = useRouteTeam() ?? getSavedTeam()
  return (
    <footer
      data-tip-theme="neutral"
      className="relative isolate overflow-hidden border-t border-border bg-card pt-[clamp(96px,13vw,190px)] pb-6 print:hidden"
    >
      <FooterWord />
      <div className="mx-auto grid max-w-[1360px] grid-cols-2 gap-x-(--g) gap-y-8 px-4 sm:px-6 lg:px-8 min-[90rem]:px-12 md:grid-cols-12 md:*:col-span-4 lg:*:col-span-2 lg:*:first:col-span-4">
        <div>
          <Link {...(team ? teamTarget(team) : { to: '/' })} className="group block">
            <span className="flex items-center gap-2.5 text-[length:calc(18px*var(--fs,1))] font-semibold group-hover:text-brand-2">
              <ScopeMark size={32} live="hover" />
              {APP.name}
            </span>
            <span className="mt-2 block text-label text-faint group-hover:text-muted-foreground">
              {APP.tagline}
            </span>
          </Link>
          <a
            href="https://github.com/average-67"
            target="_blank"
            rel="noreferrer"
            className="group mt-5 flex w-fit items-center gap-2 text-label text-muted-foreground"
          >
            <TeamMark className="w-8" />
            <span className="go">
              Made by <span className="whitespace-nowrap">average-67</span>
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
      <div className="mx-auto mt-14 max-w-[1360px] px-4 sm:px-6 lg:px-8 min-[90rem]:px-12">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-dashed border-border pt-5 pr-24 font-mono text-caption text-faint uppercase">
          <span>
            © 2026 {APP.name} by{' '}
            <a href="https://github.com/average-67" className="go whitespace-nowrap">
              average-67
            </a>
          </span>
        </div>
      </div>
    </footer>
  )
}
