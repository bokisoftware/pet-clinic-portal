import { createElement } from 'react'
import type { RouteObject } from 'react-router'
import { RoleGate } from '../../app/Router/RoleGate'
import { OwnerLoginPage } from '../../pages/OwnerLoginPage'
import { RegisterPage } from '../../pages/RegisterPage'
import { OwnerShell } from './OwnerShell'
import { AppointmentsPage } from './pages/AppointmentsPage'
import { AssistantPage } from './pages/AssistantPage'
import { BookAppointmentPage } from './pages/BookAppointmentPage'
import { PetDetailPage } from './pages/PetDetailPage'
import { PetListPage } from './pages/PetListPage'

export const ownerRoutes: RouteObject[] = [
  { index: true, Component: OwnerLoginPage },
  { path: 'register', Component: RegisterPage },
  {
    element: createElement(RoleGate, { role: 'owner' }),
    children: [
      {
        Component: OwnerShell,
        children: [
          { path: 'pets', Component: PetListPage },
          { path: 'pets/:petId', Component: PetDetailPage },
          { path: 'appointments', Component: AppointmentsPage },
          { path: 'appointments/new', Component: BookAppointmentPage },
          { path: 'assistant', Component: AssistantPage },
        ],
      },
    ],
  },
]
