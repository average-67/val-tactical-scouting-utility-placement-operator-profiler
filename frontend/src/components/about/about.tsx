import { ArrowUpRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { LOOKOUT, LOOKOUT_REPO } from '@/lib/text/notices'
import { SECTION } from './product'

const PEOPLE = [
  {
    name: 'Artem Nizhyvenko',
    handle: 'bury7',
    part: 'Backend and data',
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
    part: 'Frontend',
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
    <Card className="flex flex-col shadow-1 p-6">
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
              className="group flex items-center gap-1.5 rounded-md bg-raised px-3 py-1.5 text-label hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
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
    <section className="mt-6">
      <h2 className={SECTION}>Who built it</h2>
      <Card className="shadow-1 p-6">
        <div className="flex flex-wrap items-center gap-4">
          <img src="/logo-val.png" alt="" className="logo-dark size-16 object-contain" />
          <img src="/logo-val-light.png" alt="" className="logo-light size-16 object-contain" />
          <div className="min-w-0 flex-1">
            <h3 className="text-page leading-tight font-semibold">average-67</h3>
            <p className="text-muted-foreground">
              Just an average team with above-average ambitions. Ukraine.
            </p>
          </div>
          <a
            href="https://github.com/average-67"
            target="_blank"
            rel="noreferrer"
            className="group flex items-center gap-1.5 rounded-md bg-raised px-3 py-1.5 text-label hover:text-foreground"
          >
            github.com/average-67
            <ArrowUpRight
              aria-hidden
              className="size-3.5 text-faint group-hover:text-accent-text"
            />
          </a>
        </div>
        <p className="mt-5 max-w-[68ch] text-muted-foreground">
          We made Vantage and its sibling Lookout for the Cloud9 × JetBrains “Sky’s the Limit”
          Hackathon 2026, with JetBrains IDEs, Junie and Air.
        </p>
      </Card>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {PEOPLE.map((p) => (
          <PersonCard key={p.handle} person={p} />
        ))}
      </div>
      <Card className="mt-4 flex flex-wrap items-center gap-4 shadow-1 p-6">
        <span
          aria-hidden
          className="grid size-14 shrink-0 place-items-center rounded-lg border border-border bg-raised font-mono text-[28px] font-bold text-side-2"
        >
          L
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-section font-semibold">Also by us: Lookout</h3>
          <p className="mt-1 max-w-[68ch] text-muted-foreground">{LOOKOUT}</p>
        </div>
        <a
          href={LOOKOUT_REPO}
          target="_blank"
          rel="noreferrer"
          className="group flex items-center gap-1.5 rounded-md bg-raised px-3 py-1.5 text-label hover:text-foreground"
        >
          Lookout on GitHub
          <ArrowUpRight aria-hidden className="size-3.5 text-faint group-hover:text-accent-text" />
        </a>
      </Card>
    </section>
  )
}
