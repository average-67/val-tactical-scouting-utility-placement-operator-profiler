import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

test('the report says which maps its analysed rounds leave out when the privacy floor hides some', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[1])
  await page.route(/\/api\/teams\/[^/]+\/sheet/, async (route) => {
    const res = await route.fetch()
    const body = await res.json()
    const hold = body.maps[0].operator.hold
    body.maps[0].operator.hold = { ...hold, x: 0, n: 0, hidden: true }
    await route.fulfill({ response: res, json: body })
  })
  await open(page, `${APP.report.url}?opponent=${APP.opponent}`)
  const paper = page.getByLabel('Match report')
  await expect(paper.getByText('Rounds analysed (published only)')).toBeVisible()
  await expect(paper.getByText(/^Left out: \w+\. Too few games to publish\.$/)).toBeVisible()
})
