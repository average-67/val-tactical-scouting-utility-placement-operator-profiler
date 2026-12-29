import { createFileRoute, Link } from '@tanstack/react-router'
import { useDataCut } from '@/hooks/use-data-cut'
import { Contacts, Ext, LegalPage } from '@/components/legal/legal-page'
import { APP } from '@/lib/game/app'
import { GRID_LINE, gridNotice, REPO, riotNotice } from '@/lib/text/notices'

export const Route = createFileRoute('/terms')({ component: Terms })

function Terms() {
  const cut = useDataCut()
  return (
    <LegalPage
      title="Terms"
      updated="27 December 2026"
      sections={[
        {
          title: `What ${APP.name} is`,
          body: (
            <p>
              A free VALORANT scouting tool made by average-67 for the Cloud9 × JetBrains hackathon.
              No accounts, no payments, no ads. {cut} We may change or switch it off at any time.
            </p>
          ),
        },
        {
          title: 'Open source',
          body: (
            <p>
              Our code is free to use, change and share under the{' '}
              <Ext href={`${REPO}/blob/main/LICENSE`}>MIT licence</Ext>; it lives on{' '}
              <Ext href={REPO}>GitHub</Ext>. The licence covers the code only, not the data or
              images below. The <Ext href="/licences.txt">libraries</Ext> and{' '}
              <Ext href="/licences-fonts.txt">fonts</Ext> we use have their own licences.
            </p>
          ),
        },
        {
          title: 'Data and images',
          body: (
            <ul className="space-y-1.5">
              <li>
                <strong className="font-semibold">Match data</strong> comes from GRID (© GRID
                eSports GmbH, Riot Games; © 2026 Cloud9 Esports) under a licence for this hackathon.
                We show results and statistics only, never the raw data. {GRID_LINE}.
              </li>
              <li>
                <strong className="font-semibold">Agent, map, ability and weapon images</strong>{' '}
                come from Riot's VALORANT content catalog and belong to Riot Games.
              </li>
              <li>
                <strong className="font-semibold">Team names and logos</strong> belong to their
                teams and are shown only to identify them. A team whose terms ask for permission
                first gets a plain badge, and any team can ask us to remove its logo.
              </li>
            </ul>
          ),
        },
        {
          title: 'Using it',
          body: (
            <p>
              Read and share what you find; please don't scrape the site or copy the data out in
              bulk. Numbers come from recorded matches and can be wrong, so each one shows the games
              behind it, and the{' '}
              <Link to="/accuracy" className="text-accent-text hover:underline">
                Accuracy
              </Link>{' '}
              page shows how often our lists held. Use it to prepare, not to bet. It comes as is,
              with no guarantees.
            </p>
          ),
        },
        {
          title: 'Not official',
          body: (
            <>
              <p>
                {APP.name} is not made or endorsed by Riot Games, Cloud9, JetBrains or GRID.{' '}
                {gridNotice(APP.name)}
              </p>
              <p className="text-label text-faint">{riotNotice(APP.name)}</p>
            </>
          ),
        },
        {
          title: 'Contact',
          body: (
            <>
              <Contacts />
              <p>
                Or use <Ext href={`${REPO}/issues`}>our GitHub issues</Ext>, which are public.
              </p>
            </>
          ),
        },
      ]}
    />
  )
}
