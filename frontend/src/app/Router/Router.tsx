import './Router.css'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { useAuthBootstrap } from '../../auth/useAuth'
import { AdminLoginPage } from '../../pages/AdminLoginPage'
import { ClinicLoginPage } from '../../pages/ClinicLoginPage'
import { NotFoundPage } from '../../pages/NotFoundPage'
import { OwnerLoginPage } from '../../pages/OwnerLoginPage'
import { RegisterPage } from '../../pages/RegisterPage'
import { AdminShell } from '../../portals/admin/AdminShell'
import { AnalyticsPage } from '../../portals/admin/pages/AnalyticsPage'
import { ClinicDetailPage } from '../../portals/admin/pages/ClinicDetailPage'
import { ClinicsPage } from '../../portals/admin/pages/ClinicsPage'
import { KnowledgePage } from '../../portals/admin/pages/KnowledgePage'
import { OwnerShell } from '../../portals/owner/OwnerShell'
import { AppointmentsPage } from '../../portals/owner/pages/AppointmentsPage'
import { AssistantPage } from '../../portals/owner/pages/AssistantPage'
import { BookAppointmentPage } from '../../portals/owner/pages/BookAppointmentPage'
import { PetDetailPage } from '../../portals/owner/pages/PetDetailPage'
import { PetListPage } from '../../portals/owner/pages/PetListPage'
import { AppointmentPage } from '../../portals/vet/pages/AppointmentPage'
import { ClinicSettingsPage } from '../../portals/vet/pages/ClinicSettingsPage'
import { PatientDetailPage } from '../../portals/vet/pages/PatientDetailPage'
import { PatientsPage } from '../../portals/vet/pages/PatientsPage'
import { SchedulePage } from '../../portals/vet/pages/SchedulePage'
import { VetShell } from '../../portals/vet/VetShell'
import { RoleGate } from './RoleGate'

// Routes from section 18.6. Portal routes are nested under a RoleGate + shell.
export function Router() {
  useAuthBootstrap()
  return (
    <BrowserRouter>
      <div className="router">
        <Routes>
          <Route path="/" element={<ClinicLoginPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />

          <Route path="/portal/:clinicSlug">
            <Route index element={<OwnerLoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route element={<RoleGate role="owner" />}>
              <Route element={<OwnerShell />}>
                <Route path="pets" element={<PetListPage />} />
                <Route path="pets/:petId" element={<PetDetailPage />} />
                <Route path="appointments" element={<AppointmentsPage />} />
                <Route path="appointments/new" element={<BookAppointmentPage />} />
                <Route path="assistant" element={<AssistantPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="/clinic" element={<RoleGate role="vet" />}>
            <Route element={<VetShell />}>
              <Route index element={<Navigate to="schedule" replace />} />
              <Route path="schedule" element={<SchedulePage />} />
              <Route path="appointments/:appointmentId" element={<AppointmentPage />} />
              <Route path="patients" element={<PatientsPage />} />
              <Route path="patients/:petId" element={<PatientDetailPage />} />
              <Route path="settings" element={<ClinicSettingsPage />} />
            </Route>
          </Route>

          <Route path="/admin" element={<RoleGate role="admin" />}>
            <Route element={<AdminShell />}>
              <Route index element={<Navigate to="clinics" replace />} />
              <Route path="clinics" element={<ClinicsPage />} />
              <Route path="clinics/:clinicId" element={<ClinicDetailPage />} />
              <Route path="knowledge" element={<KnowledgePage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}
