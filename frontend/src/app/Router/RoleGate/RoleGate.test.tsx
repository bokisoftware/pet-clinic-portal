import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { Route, Routes } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { clearSession, setSession } from '../../../auth/store'
import { server } from '../../../test-utils/msw'
import { renderWithProviders } from '../../../test-utils/render'
import { RoleGate } from './RoleGate'

const owner = {
  id: 'u1',
  email: 'o@x',
  role: 'owner' as const,
  displayName: 'Mia',
  clinicId: 'c1',
  clinicSlug: 'north-paws',
}

function renderAt(route: string) {
  return renderWithProviders(
    <Routes>
      <Route path="/c/:clinicSlug/owner" element={<RoleGate role="owner" />}>
        <Route path="pets" element={<div data-testid="pets">pets</div>} />
      </Route>
      <Route path="/c/:clinicSlug/vet" element={<RoleGate role="vet" />}>
        <Route path="schedule" element={<div data-testid="schedule">schedule</div>} />
      </Route>
      <Route path="/c/:clinicSlug/login" element={<div data-testid="login">login</div>} />
      <Route path="/admin" element={<RoleGate role="admin" />}>
        <Route path="clinics" element={<div data-testid="admin">admin</div>} />
      </Route>
      <Route path="/admin/login" element={<div data-testid="admin-login">admin login</div>} />
    </Routes>,
    { route },
  )
}

describe('RoleGate', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
  afterEach(() => server.resetHandlers())
  afterAll(() => server.close())
  beforeEach(() => clearSession())

  it('renders the child route for the right role and clinic', () => {
    setSession('tok', owner)
    renderAt('/c/north-paws/owner/pets')
    expect(screen.getByTestId('pets')).toBeInTheDocument()
  })

  it('redirects an anonymous user to the portal login', () => {
    renderAt('/c/north-paws/owner/pets')
    expect(screen.getByTestId('login')).toBeInTheDocument()
  })

  it('redirects an anonymous admin visitor to /admin/login', () => {
    renderAt('/admin/clinics')
    expect(screen.getByTestId('admin-login')).toBeInTheDocument()
  })

  it('redirects a user with the wrong role to their own home', () => {
    setSession('tok', owner)
    renderAt('/c/north-paws/vet/schedule')
    expect(screen.getByTestId('pets')).toBeInTheDocument()
  })

  it("logs out and redirects when the URL's clinic is not the token's clinic", async () => {
    let logoutCalls = 0
    server.use(
      http.post('/api/v1/auth/logout', () => {
        logoutCalls++
        return HttpResponse.json({ ok: true })
      }),
    )
    setSession('tok', owner)
    renderAt('/c/south-tails/owner/pets')
    await waitFor(() => expect(screen.getByTestId('login')).toBeInTheDocument())
    expect(logoutCalls).toBe(1)
    expect(screen.queryByTestId('pets')).not.toBeInTheDocument()
  })
})
