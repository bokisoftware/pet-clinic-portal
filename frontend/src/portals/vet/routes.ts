import { createElement } from 'react'
import { Navigate, type RouteObject } from 'react-router'
import { RoleGate } from '../../app/Router/RoleGate'
import { AppointmentPage } from './pages/AppointmentPage'
import { ClinicSettingsPage } from './pages/ClinicSettingsPage'
import { PatientDetailPage } from './pages/PatientDetailPage'
import { PatientsPage } from './pages/PatientsPage'
import { SchedulePage } from './pages/SchedulePage'
import { VetShell } from './VetShell'

export const vetRoutes: RouteObject[] = [
  {
    element: createElement(RoleGate, { role: 'vet' }),
    children: [
      {
        Component: VetShell,
        children: [
          { index: true, element: createElement(Navigate, { to: 'schedule', replace: true }) },
          { path: 'schedule', Component: SchedulePage },
          { path: 'appointments/:appointmentId', Component: AppointmentPage },
          { path: 'patients', Component: PatientsPage },
          { path: 'patients/:petId', Component: PatientDetailPage },
          { path: 'settings', Component: ClinicSettingsPage },
        ],
      },
    ],
  },
]
