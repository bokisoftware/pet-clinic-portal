import './Router.css';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { useAuthBootstrap } from '../../auth/useAuth';
import { RouteError } from '../../components/RouteError';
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

const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      { path: PUBLIC.clinicLogin, Component: ClinicLoginPage },
      { path: PUBLIC.demo, Component: DemoStartPage },
      { path: PUBLIC.demoHow, Component: HowDemoWorksPage },
      { path: PUBLIC.demoAi, Component: AiFeaturesPage },
      { path: PUBLIC.adminLogin, Component: AdminLoginPage },
      { path: PUBLIC.signup, Component: SignupPage },
      { path: PUBLIC.privacy, Component: PrivacyPage },
      { path: MOUNT.owner, children: ownerRoutes },
      { path: MOUNT.vet, children: vetRoutes },
      { path: MOUNT.admin, children: adminRoutes },
      { path: '*', Component: NotFoundPage },
    ],
  },
]);

export function Router() {
  useAuthBootstrap();
  return <RouterProvider router={router} />;
}
