import { createFileRoute, Link } from '@tanstack/react-router'
import { useDataCut } from '@/hooks/use-data-cut'
import { Ext, LegalPage } from '@/components/legal/legal-page'
import { CREDIT, LICENCE, REPO, riotNotice, TEAM_MARKS } from '@/lib/text/notices'

export const Route = createFileRoute('/terms')({ component: Terms })

function Terms() {
  const cut = useDataCut()
  return (
    <LegalPage
      title="Terms"
      updated="21 December 2026"
      sections={[
        {
          title: 'What Vantage is',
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
              The code is open source under the{' '}
              <Ext href={`${REPO}/blob/main/LICENSE`}>MIT licence</Ext> and lives on{' '}
              <Ext href={REPO}>GitHub</Ext>. The licence covers our code only, not the data or
              images below.
            </p>
          ),
        },
        {
          title: 'Data and images',
          body: (
            <p>
              {LICENCE} {CREDIT} Player countries come from vlr.gg and Liquipedia (
              <Ext href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</Ext>).{' '}
              {TEAM_MARKS}
            </p>
          ),
        },
        {
          title: 'Using it',
          body: (
            <p>
              Read and share what you find, but please don't scrape the site or copy the data out in
              bulk. The numbers come from recorded matches and can be wrong; each one shows the
              games behind it, and the{' '}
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
            <p>
              Vantage is not made or endorsed by Riot Games, Cloud9, JetBrains or GRID.{' '}
              {riotNotice('Vantage')}
            </p>
          ),
        },
        {
          title: 'Contact',
          body: (
            <p>
              Questions go to <Ext href={`${REPO}/issues`}>our GitHub issues</Ext>.
            </p>
          ),
        },
      ]}
    />
  )
}
