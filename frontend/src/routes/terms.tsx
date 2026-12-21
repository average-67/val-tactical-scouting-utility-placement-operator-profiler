import { createFileRoute, Link } from '@tanstack/react-router'
import { useDataCut } from '@/hooks/use-data-cut'
import { Ext, LegalPage } from '@/components/legal/legal-page'
import { CREDIT, LICENCE, REPO, riotNotice, TEAM_MARKS } from '@/lib/text/notices'

export const Route = createFileRoute('/terms')({ component: Terms })

function Terms() {
  const cut = useDataCut()
  return (
    <LegalPage
      title="Terms of use"
      updated="21 December 2026"
      intro={
        <p>
          These terms cover your use of Vantage, a free VALORANT scouting tool built by the team
          average-67 for the Cloud9 × JetBrains hackathon. By using the site you agree to them. They
          are short on purpose; if something is unclear, ask us.
        </p>
      }
      sections={[
        {
          id: 'service',
          title: 'The service',
          body: (
            <>
              <p>
                Vantage shows statistics about professional VALORANT teams and players. There are no
                accounts, no payments and no ads. {cut}
              </p>
              <p>
                It is a hackathon project: we may change it, pause it or switch it off at any time,
                without notice.
              </p>
            </>
          ),
        },
        {
          id: 'licence',
          title: 'Open source under the MIT licence',
          body: (
            <>
              <p>
                The source code of Vantage is open source under the{' '}
                <Ext href={`${REPO}/blob/main/LICENSE`}>MIT licence</Ext>. You may use, copy, change
                and share the code, as that licence says. The code lives on{' '}
                <Ext href={REPO}>GitHub</Ext>.
              </p>
              <p>
                The MIT licence covers our code only. It does not cover the match data, the game
                images or the team names and logos described below.
              </p>
            </>
          ),
        },
        {
          id: 'content',
          title: 'Data and game content',
          body: (
            <ul className="space-y-2">
              <li>
                {LICENCE} You may read and present the numbers; you may not copy the data out in
                bulk.
              </li>
              <li>{CREDIT}</li>
              <li>
                Player countries come from vlr.gg and Liquipedia; Liquipedia text is licensed under{' '}
                <Ext href={'https://creativecommons.org/licenses/by-sa/3.0/'}>CC BY-SA 3.0</Ext>.
              </li>
              <li>{TEAM_MARKS} A team that asks gets its logo removed.</li>
            </ul>
          ),
        },
        {
          id: 'use',
          title: 'Fair use of the site',
          body: (
            <>
              <p>Please do not:</p>
              <ul className="space-y-1">
                <li>scrape the site or the API to rebuild or resell the data,</li>
                <li>
                  send more requests than a person would; the server limits each client to 1,200
                  requests a minute,
                </li>
                <li>try to break, overload or get around the protections of the service.</li>
              </ul>
            </>
          ),
        },
        {
          id: 'accuracy',
          title: 'No guarantees',
          body: (
            <>
              <p>
                Vantage is provided “as is”. The numbers come from recorded matches and can be
                incomplete or wrong; every number shows the games behind it so you can judge it. The{' '}
                <Link to="/accuracy" className="text-accent-text hover:underline">
                  Accuracy
                </Link>{' '}
                page shows how often our lists held in later matches.
              </p>
              <p>
                Use it to prepare, not to bet. As far as the law allows, we are not liable for
                decisions made with it. Nothing here limits rights you have under the law of your
                country.
              </p>
            </>
          ),
        },
        {
          id: 'riot',
          title: 'Riot Games',
          body: <p>{riotNotice('Vantage')}</p>,
        },
        {
          id: 'affiliation',
          title: 'Who we are not',
          body: (
            <p>
              Vantage is made by average-67. It is not made, endorsed or sponsored by Riot Games,
              Cloud9, JetBrains or GRID.
            </p>
          ),
        },
        {
          id: 'changes',
          title: 'Changes and contact',
          body: (
            <p>
              We may update these terms; the date at the top shows the last change. Questions go to{' '}
              <Ext href={`${REPO}/issues`}>our GitHub issues</Ext>.
            </p>
          ),
        },
      ]}
    />
  )
}
