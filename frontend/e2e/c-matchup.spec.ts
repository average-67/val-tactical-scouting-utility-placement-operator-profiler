import { expect, test } from './fixtures'
import { open } from './helpers'

const main = (p: import('@playwright/test').Page) => p.locator('main')

test('B5 head to head: a self-match and a Last N window do not claim a team has no maps', async ({
  page,
}) => {
  await open(page, '/teams/cloud9/matchup?vs=cloud9&window=all')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(main(page)).not.toContainText(/has no maps in/)
  await open(page, '/teams/cloud9/matchup?vs=sentinels&window=last-10')
  await expect(page.getByRole('heading', { name: 'Cloud9 vs Sentinels', level: 1 })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(main(page)).not.toContainText(/has no maps in/)
})

test('B6 head to head: the side by side spots follow every map both teams played, not only maps with a counter hit', async ({
  page,
}) => {
  await open(page, '/teams/cloud9/matchup?vs=sentinels&window=all')
  const group = main(page).getByRole('group', { name: 'Map for both teams' })
  await expect(group.getByRole('button', { name: 'Icebox' })).toBeVisible()
  await group.getByRole('button', { name: 'Icebox' }).click()
  await expect(
    main(page).getByRole('heading', {
      name: 'Where do both teams put utility on Icebox?',
    }),
  ).toBeVisible()
})
