import { expect, test, type Page } from '@playwright/test'
import { expectNoBlockingViolations, settle, type KnownViolation } from '../../fixtures/a11y.js'
import { contextFor } from '../../fixtures/auth.js'
import { sandboxSlug, startDemo, switchTo } from '../../fixtures/demo.js'
import { clinic, pet } from '../../fixtures/seed.js'

const KNOWN: readonly KnownViolation[] = []

type PortalPage = { key: string; path: string; ready: string }

const northPaws = clinic('northPaws').slug

const PUBLIC: PortalPage[] = [
  { key: 'public/clinic-login', path: '/', ready: 'clinic-login-page' },
  { key: 'public/owner-login', path: `/portal/${northPaws}`, ready: 'login-button' },
  { key: 'public/owner-register', path: `/portal/${northPaws}/register`, ready: 'register-button' },
  { key: 'public/admin-login', path: '/admin/login', ready: 'login-button' },
  { key: 'public/signup', path: '/signup', ready: 'demo-callout' },
  { key: 'public/privacy', path: '/privacy', ready: 'privacy-page' },
  { key: 'demo/start', path: '/demo', ready: 'demo-start-page' },
  { key: 'demo/how-it-works', path: '/demo/how-it-works', ready: 'how-demo-works-page' },
]

const OWNER: PortalPage[] = [
  { key: 'owner/home', path: 'home', ready: 'home-page' },
  { key: 'owner/pets', path: 'pets', ready: 'owner-shell' },
  { key: 'owner/pet', path: `pets/${pet('max').id}`, ready: 'pet-detail-name' },
  { key: 'owner/appointments', path: 'appointments', ready: 'appointments-page' },
  { key: 'owner/book', path: 'appointments/new', ready: 'book-appointment-page' },
  { key: 'owner/invoices', path: 'invoices', ready: 'invoices-page' },
  { key: 'owner/messages', path: 'messages', ready: 'owner-shell' },
  { key: 'owner/assistant', path: 'assistant', ready: 'owner-shell' },
  { key: 'owner/account', path: 'account', ready: 'owner-shell' },
]

const VET: PortalPage[] = [
  { key: 'vet/today', path: '/clinic/today', ready: 'today-page' },
  { key: 'vet/schedule', path: '/clinic/schedule', ready: 'vet-shell' },
  { key: 'vet/patients', path: '/clinic/patients', ready: 'patients-page' },
  { key: 'vet/patient', path: `/clinic/patients/${pet('max').id}`, ready: 'patient-detail-page' },
  { key: 'vet/inbox', path: '/clinic/inbox', ready: 'vet-shell' },
  { key: 'vet/billing', path: '/clinic/billing', ready: 'billing-page' },
  { key: 'vet/settings', path: '/clinic/settings', ready: 'vet-shell' },
]

const ADMIN: PortalPage[] = [
  { key: 'admin/overview', path: '/admin/overview', ready: 'admin-shell' },
  { key: 'admin/clinics', path: '/admin/clinics', ready: 'clinics-page' },
  { key: 'admin/knowledge', path: '/admin/knowledge', ready: 'admin-shell' },
  { key: 'admin/analytics', path: '/admin/analytics', ready: 'admin-shell' },
  { key: 'admin/administrators', path: '/admin/administrators', ready: 'admin-shell' },
]

async function audit(page: Page, target: PortalPage): Promise<void> {
  await page.goto(target.path)
  await expect(page.getByTestId(target.ready).first()).toBeVisible()
  await settle(page)
  await expectNoBlockingViolations(page, target.key, KNOWN, test.info())
}

test.describe('accessibility: public and demo entry pages', () => {
  for (const target of PUBLIC) test(target.key, ({ page }) => audit(page, target))
})

test.describe('accessibility: owner portal', () => {
  for (const target of OWNER)
    test(target.key, async ({ browser }) => {
      const context = await contextFor(browser, 'miaWalker')
      const page = await context.newPage()
      await audit(page, { ...target, path: `/portal/${northPaws}/${target.path}` })
      await context.close()
    })
})

test.describe('accessibility: vet portal', () => {
  for (const target of VET)
    test(target.key, async ({ browser }) => {
      const context = await contextFor(browser, 'benCarter')
      const page = await context.newPage()
      await audit(page, target)
      await context.close()
    })
})

test.describe('accessibility: admin portal', () => {
  for (const target of ADMIN)
    test(target.key, async ({ browser }) => {
      const context = await contextFor(browser, 'admin')
      const page = await context.newPage()
      await audit(page, target)
      await context.close()
    })
})

test.describe('accessibility: demo sandbox', () => {
  test('demo/vet-today, demo/scenarios and demo/owner-home', async ({ page }) => {
    await startDemo(page)
    await audit(page, { key: 'demo/vet-today', path: '/clinic/today', ready: 'demo-banner' })

    await page.getByTestId('scenarios-button').click()
    await page.getByTestId('help-scenarios').click()
    await expect(page.getByTestId('scenario-visit')).toBeVisible()
    await expect(page.getByTestId('help-how')).toBeHidden()
    await settle(page)
    await expectNoBlockingViolations(page, 'demo/scenarios', KNOWN, test.info())
    await page.getByTestId('scenarios-close').click()

    await switchTo(page, 'owner')
    await audit(page, {
      key: 'demo/owner-home',
      path: `/portal/${sandboxSlug(page)}/home`,
      ready: 'home-page',
    })
  })
})
