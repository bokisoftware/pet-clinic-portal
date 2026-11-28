import { LandingPage } from '../../pages/LandingPage';
import { LoginLinkPage } from '../../pages/LoginLinkPage';
import { VerifyEmailPage } from '../../pages/VerifyEmailPage';
import { ForgotPasswordPage } from '../../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../../pages/ResetPasswordPage';
import type { RouteObject } from 'react-router';
import { RouteError } from './RouteError';
import { AiFeaturesPage } from '../../pages/AiFeaturesPage';
import { AdminLoginPage } from '../../pages/AdminLoginPage';
import { ClinicLoginPage } from '../../pages/ClinicLoginPage';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { DemoStartPage } from '../../pages/DemoStartPage';
import { HowDemoWorksPage } from '../../pages/HowDemoWorksPage';
import { PrivacyPage } from '../../pages/PrivacyPage';
import { SignupPage } from '../../pages/SignupPage';
import { adminRoutes } from '../../portals/admin/routes';
import { ownerRoutes } from '../../portals/owner/routes';
import { vetRoutes } from '../../portals/vet/routes';
import { MOUNT, PUBLIC } from '../paths';

export const ROUTES: RouteObject[] = [
  {
    ErrorBoundary: RouteError,
    children: [
      { path: PUBLIC.home, Component: LandingPage },
      { path: PUBLIC.clinicLogin, Component: ClinicLoginPage },
      { path: PUBLIC.demo, Component: DemoStartPage },
      { path: PUBLIC.demoHow, Component: HowDemoWorksPage },
      { path: PUBLIC.demoAi, Component: AiFeaturesPage },
      { path: PUBLIC.adminLogin, Component: AdminLoginPage },
      { path: PUBLIC.signup, Component: SignupPage },
      { path: PUBLIC.privacy, Component: PrivacyPage },
      { path: PUBLIC.forgot, Component: ForgotPasswordPage },
      { path: PUBLIC.reset, Component: ResetPasswordPage },
      { path: PUBLIC.verify, Component: VerifyEmailPage },
      { path: PUBLIC.loginLink, Component: LoginLinkPage },
      { path: MOUNT.owner, children: ownerRoutes },
      { path: MOUNT.vet, children: vetRoutes },
      { path: MOUNT.admin, children: adminRoutes },
      { path: '*', Component: NotFoundPage },
    ],
  },
];
