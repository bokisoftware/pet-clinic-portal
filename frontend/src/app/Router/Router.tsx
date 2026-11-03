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
import { MailLoginPage } from '../../pages/MailLoginPage';
import { MailPage } from '../../pages/MailPage';
import { PrivacyPage } from '../../pages/PrivacyPage';
import { SignupPage } from '../../pages/SignupPage';
import { adminRoutes } from '../../portals/admin/routes';
import { ownerRoutes } from '../../portals/owner/routes';
import { vetRoutes } from '../../portals/vet/routes';

const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      { path: '/', Component: ClinicLoginPage },
      { path: '/demo', Component: DemoStartPage },
      { path: '/demo/how-it-works', Component: HowDemoWorksPage },
      { path: '/demo/ai', Component: AiFeaturesPage },
      { path: '/admin/login', Component: AdminLoginPage },
      { path: '/signup', Component: SignupPage },
      { path: '/privacy', Component: PrivacyPage },
      { path: '/mail', Component: MailPage },
      { path: '/mail/login', Component: MailLoginPage },
      { path: '/mail/:messageId', Component: MailPage },
      { path: '/portal/:clinicSlug', children: ownerRoutes },
      { path: '/clinic', children: vetRoutes },
      { path: '/admin', children: adminRoutes },
      { path: '*', Component: NotFoundPage },
    ],
  },
]);

export function Router() {
  useAuthBootstrap();
  return <RouterProvider router={router} />;
}
