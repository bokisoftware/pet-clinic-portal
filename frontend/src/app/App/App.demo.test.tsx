import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { server } from '../../test-utils/msw'
import { App } from './App'

describe('App in demo mode', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
  afterAll(() => server.close())

  it('shows the demo start page instead of the login in demo mode and reports a busy demo', async () => {
    server.use(
      http.post('*/api/v1/auth/refresh', () => new HttpResponse(null, { status: 204 })),
      http.get('*/api/v1/demo/config', () =>
        HttpResponse.json({ enabled: true, turnstileSiteKey: null, resetHourUtc: 3, leaseMinutes: 120 }),
      ),
      http.post('*/api/v1/demo/start', () =>
        HttpResponse.json(
          { error: { code: 'BUSY', message: 'The demo is busy: every sandbox clinic is in use.' } },
          { status: 503 },
        ),
      ),
    )
    render(<App />)
    expect(await screen.findByTestId('demo-start-page')).toBeInTheDocument()
    expect(screen.queryByTestId('clinic-login-page')).not.toBeInTheDocument()
    expect(screen.getByTestId('demo-notice')).toHaveTextContent('fictional data')
    screen.getByTestId('start-demo-button').click()
    expect(await screen.findByTestId('demo-start-error')).toHaveTextContent('The demo is busy')
  })
})
