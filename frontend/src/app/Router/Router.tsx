import './Router.css'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { useAuthBootstrap } from '../../auth/useAuth'
import { AdminLoginPage } from '../../pages/AdminLoginPage'
import { ClinicLoginPage } from '../../pages/ClinicLoginPage'
import { NotFoundPage } from '../../pages/NotFoundPage'
import { SignupPage } from '../../pages/SignupPage'
import { adminRoutes } from '../../portals/admin/routes'
import { ownerRoutes } from '../../portals/owner/routes'
import { vetRoutes } from '../../portals/vet/routes'

const router = createBrowserRouter([
  { path: '/', Component: ClinicLoginPage },
  { path: '/admin/login', Component: AdminLoginPage },
  { path: '/signup', Component: SignupPage },
  { path: '/portal/:clinicSlug', children: ownerRoutes },
  { path: '/clinic', children: vetRoutes },
  { path: '/admin', children: adminRoutes },
  { path: '*', Component: NotFoundPage },
])

export function Router() {
  useAuthBootstrap()
  return <RouterProvider router={router} />
}
