import { ArrowUpRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { APP } from '@/lib/game/app'
import { ScopeMark } from '@/components/app/sidebar/scope-mark'
import { TeamMark } from '@/components/app/sidebar/team-mark'
import { SECTION } from './product'

const PEOPLE = [
  {
    name: 'Artem Nizhyvenko',
    handle: 'bury7',
    part: 'Backend and Data Engineer',
    headline:
      'Software Engineer at Osavul · Cybersecurity enthusiast · Student at Kharkiv National University of Radio Electronics',
    bio: [
      'I work as a Software Engineer at Osavul and study Cybersecurity and Information Protection at Kharkiv National University of Radio Electronics, with high academic results.',
      'I write Python, C++, JavaScript, SQL, HTML and CSS, with a strong base in web security and computer networks and hands-on work running Linux and Windows systems. I build ETL and ELT pipelines, design and tune databases, and ship with Docker, Kubernetes and GitHub Actions on AWS and GCP.',
      'I take part in CTF competitions and hackathons for practical security challenges and team problem solving.',
    ],
    links: [
      { label: 'GitHub', href: 'https://github.com/bury7', text: 'github.com/bury7' },
      {
        label: 'LinkedIn',
        href: 'https://www.linkedin.com/in/bury7',
        text: 'linkedin.com/in/bury7',
      },
    ],
  },
  {
    name: 'Vladyslav Chelyk',
    handle: 'zdtexus',
    part: 'Frontend Engineer',
    headline: 'Full-stack developer · Student at University of West Bohemia',
    bio: [
      'I study Computer Science at the University of West Bohemia and am advancing in AI and Data Science through the GCI World program at the University of Tokyo.',
      'I write Python, JavaScript, SQL, HTML and CSS, with a strong base in web security and computer networks, and have hands-on experience building complex enterprise products in a team across many repositories.',
    ],
    links: [
      { label: 'GitHub', href: 'https://github.com/zdtexus', text: 'github.com/zdtexus' },
      {
        label: 'LinkedIn',
        href: 'https://www.linkedin.com/in/vladyslav-chelyk',
        text: 'linkedin.com/in/vladyslav-chelyk',
      },
    ],
  },
] as const

type Person = (typeof PEOPLE)[number]

function PersonCard({ person }: { person: Person }) {
  return (
    <Card className="flex flex-col p-(--g)">
      <div className="flex items-center gap-4">
        <img
          src={`/team/${person.handle}.webp`}
          alt=""
          width={72}
          height={72}
          className="size-18 shrink-0 rounded-lg border border-border object-cover"
        />
        <div className="min-w-0">
          <h3 className="text-section font-semibold">{person.name}</h3>
          <p className="font-mono text-label text-accent-text">{person.part}</p>
        </div>
      </div>
      <p className="mt-4 text-label text-faint">{person.headline}</p>
      <div className="mt-3 space-y-2 text-muted-foreground">
        {person.bio.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <ul className="mt-auto flex flex-wrap gap-2 pt-5">
        {person.links.map((l) => (
          <li key={l.href}>
            <a
              href={l.href}
              target="_blank"
              rel="noreferrer"
              aria-label={`${person.name} on ${l.label}`}
              className="group flex items-center gap-1.5 rounded-md bg-raised px-2.5 py-1 text-label max-sm:min-h-11 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              {l.label}
              <ArrowUpRight
                aria-hidden
                className="size-3.5 text-faint group-hover:text-accent-text"
              />
            </a>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function AboutTeam() {
  return (
    <section className="mt-(--g)" data-tip-theme="neutral">
      <h2 className={SECTION}>Who built it</h2>
      <Card className="group p-(--g)">
        <div className="flex flex-wrap items-center gap-4">
          <TeamMark className="w-20" />
          <div className="min-w-48 flex-1">
            <h3 className="text-section font-semibold">average-67</h3>
            <p className="text-muted-foreground">
              Just an average team with above-average ambitions. Ukraine.
            </p>
          </div>
          <a
            href="https://github.com/average-67"
            target="_blank"
            rel="noreferrer"
            className="group flex items-center gap-1.5 rounded-md bg-raised px-2.5 py-1 text-label max-sm:min-h-11 hover:text-foreground"
          >
            github.com/average-67
            <ArrowUpRight
              aria-hidden
              className="size-3.5 text-faint group-hover:text-accent-text"
            />
          </a>
        </div>
        <p className="mt-5 max-w-[68ch] text-muted-foreground">
          We made {APP.name} and its sibling {APP.sibling.name} for the Cloud9 × JetBrains “Sky’s
          the Limit” Hackathon 2026, with JetBrains IDEs, Junie and Air.
        </p>
      </Card>
      <div className="mt-(--g) grid gap-(--g) lg:grid-cols-2">
        {PEOPLE.map((p) => (
          <PersonCard key={p.handle} person={p} />
        ))}
      </div>
      <Card className="mt-(--g) flex flex-wrap items-center gap-4 p-(--g)">
        <ScopeMark letter={APP.sibling.letter} size={64} live="hover" />
        <div className="min-w-48 flex-1">
          <h3 className="text-section font-semibold">Also by us: {APP.sibling.name}</h3>
          <p className="mt-1 max-w-[68ch] text-muted-foreground">{APP.sibling.about}</p>
        </div>
        {[
          { label: `Open ${APP.sibling.name}`, href: APP.sibling.site },
          { label: 'GitHub', href: APP.sibling.repo },
        ].map((l) => (
          <a
            key={l.href}
            href={l.href}
            target="_blank"
            rel="noreferrer"
            className="group flex items-center gap-1.5 rounded-md bg-raised px-2.5 py-1 text-label max-sm:min-h-11 hover:text-foreground"
          >
            {l.label}
            <ArrowUpRight
              aria-hidden
              className="size-3.5 text-faint group-hover:text-accent-text"
            />
          </a>
        ))}
      </Card>
    </section>
  )
}
