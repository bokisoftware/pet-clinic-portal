import './AdminLoginPage.css'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import PetsIcon from '@mui/icons-material/PetsOutlined'
import { Navigate, useNavigate } from 'react-router'
import { homeFor } from '../../auth/store'
import { useAuth } from '../../auth/useAuth'
import type { LoginCredentials } from '../../api/hooks/useAuthApi'
import { LoginForm } from '../../components/LoginForm'
import { ADMIN_DEMO_ACCOUNTS } from '../../lib/demoAccounts'

export function AdminLoginPage() {
  const { status, user, login } = useAuth()
  const navigate = useNavigate()

  if (status === 'authenticated' && user && user.role === 'admin') {
    return <Navigate to={homeFor(user)} replace />
  }

  async function onSubmit(values: LoginCredentials) {
    const me = await login({ ...values, as: 'admin' })
    void navigate(homeFor(me), { replace: true })
  }

  return (
    <Box className="admin-login-page" data-testid="admin-login-page">
      <Container maxWidth="xs">
        <Card className="card">
          <Typography className="brand" component="p">
            <PetsIcon fontSize="small" />
            Pet Portal
          </Typography>
          <Typography className="title" variant="h4" component="h1">
            Admin login
          </Typography>
          <LoginForm onSubmit={onSubmit} demoAccounts={ADMIN_DEMO_ACCOUNTS} />
        </Card>
      </Container>
    </Box>
  )
}
