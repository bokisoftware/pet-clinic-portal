import './RoleGate.css'
import { useEffect } from 'react'
import { Navigate, Outlet, useParams } from 'react-router'
import { homeFor, loginFor } from '../../../auth/store'
import { useAuth } from '../../../auth/useAuth'
import type { Role } from '../../../api/types'
import { LoadingState } from '../../../components/LoadingState'

type Props = { role: Role }

// Section 18.6 rule 24: wrong role → that user's home; clinic slug ≠ token clinic → logout + that clinic's login.
export function RoleGate({ role }: Props) {
  const { status, user, logout } = useAuth()
  const { clinicSlug } = useParams()
  const slugMismatch =
    status === 'authenticated' &&
    user !== null &&
    role !== 'admin' &&
    clinicSlug !== undefined &&
    user.clinicSlug !== clinicSlug

  useEffect(() => {
    if (slugMismatch) void logout()
  }, [slugMismatch, logout])

  if (status === 'loading' || slugMismatch) {
    return (
      <div className="role-gate">
        <LoadingState label="Checking your session" />
      </div>
    )
  }
  if (status === 'anonymous' || user === null) {
    return <Navigate to={loginFor(role === 'admin' ? null : (clinicSlug ?? null))} replace />
  }
  if (user.role !== role) {
    return <Navigate to={homeFor(user)} replace />
  }
  return <Outlet />
}
