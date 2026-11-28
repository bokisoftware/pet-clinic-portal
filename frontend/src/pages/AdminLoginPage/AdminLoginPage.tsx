import { PUBLIC } from '../../app/paths';
import './AdminLoginPage.css';
import Typography from '@mui/material/Typography';
import { Navigate, useNavigate } from 'react-router';
import { homeFor } from '../../auth/store';
import { useAuth } from '../../auth/useAuth';
import type { LoginCredentials } from '../../components/auth/LoginForm/LoginForm.types';
import { LoginForm } from '../../components/auth/LoginForm';
import { PublicPage } from '../../components/layout/PublicPage';

export function AdminLoginPage() {
  const { status, user, login } = useAuth();
  const navigate = useNavigate();

  if (status === 'authenticated' && user && user.role === 'admin') {
    return <Navigate to={homeFor(user)} replace />;
  }

  async function onSubmit(values: LoginCredentials) {
    const me = await login({ ...values, as: 'admin' });
    void navigate(homeFor(me), { replace: true });
  }

  return (
    <PublicPage className="admin-login-page" testId="admin-login-page">
      <Typography className="title" variant="h4" component="h1">
        Admin login
      </Typography>
      <LoginForm onSubmit={onSubmit} forgotHref={PUBLIC.forgot} />
    </PublicPage>
  );
}
