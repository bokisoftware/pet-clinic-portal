import { cleanup, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { markRoute, markScenarioStep } from '../../lib/scenarios'
import { server } from '../../test-utils/msw'
import { renderWithProviders } from '../../test-utils/render'
import { ScenariosPanel } from './ScenariosPanel'

describe('ScenariosPanel', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
  afterAll(() => server.close())
  afterEach(() => {
    cleanup()
    server.resetHandlers()
  })

  it('ticks steps from the sandbox data and from pages the visitor opened', async () => {
    server.use(
      http.get('*/api/v1/demo/scenarios', () =>
        HttpResponse.json({ 'messages.owner': true, 'messages.vet': true, 'visit.booked': true }),
      ),
    )
    markRoute('/clinic/today')
    markScenarioStep('assistant.asked')
    renderWithProviders(<ScenariosPanel open onClose={() => undefined} />)
    const messages = await screen.findByTestId('scenario-messages')
    expect(await within(messages).findByText(/done/)).toBeInTheDocument()
    expect(screen.getByTestId('scenario-step-visit.booked')).toHaveAttribute('data-done', 'true')
    expect(screen.getByTestId('scenario-step-visit.paid')).toHaveAttribute('data-done', 'false')
    expect(screen.getByTestId('scenario-step-insights.noshow')).toHaveAttribute('data-done', 'true')
    expect(screen.getByTestId('scenario-step-assistant.asked')).toHaveAttribute('data-done', 'true')
    expect(screen.getByTestId('scenario-step-assistant.opened')).toHaveAttribute('data-done', 'false')
  })
})
