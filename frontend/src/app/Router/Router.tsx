import './Router.css'
import { createElement } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { useAuthBootstrap } from '../../auth/useAuth'
import { AdminLoginPage } from '../../pages/AdminLoginPage'
import { ClinicLoginPage } from '../../pages/ClinicLoginPage'
import { NotFoundPage } from '../../pages/NotFoundPage'
import { PrivacyPage } from '../../pages/PrivacyPage'
import { SignupPage } from '../../pages/SignupPage'
import { adminRoutes } from '../../portals/admin/routes'
import { ownerRoutes } from '../../portals/owner/routes'
import { vetRoutes } from '../../portals/vet/routes'
import { DemoEntryRoute } from './DemoEntryRoute'

const router = createBrowserRouter([
  { path: '/', element: createElement(DemoEntryRoute, { page: ClinicLoginPage }) },
  { path: '/admin/login', Component: AdminLoginPage },
  {
    path: '/signup',
    element: createElement(DemoEntryRoute, {
      page: SignupPage,
      reason:
        'Creating a clinic is switched off in the public demo. Start one of the sandbox clinics instead.',
    }),
  },
  { path: '/privacy', Component: PrivacyPage },
  { path: '/portal/:clinicSlug', children: ownerRoutes },
  { path: '/clinic', children: vetRoutes },
  { path: '/admin', children: adminRoutes },
  { path: '*', Component: NotFoundPage },
])

export function Router() {
  useAuthBootstrap()
  return <RouterProvider router={router} />
}
