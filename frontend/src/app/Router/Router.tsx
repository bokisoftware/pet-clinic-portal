import './Router.css';
import { useEffect, useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { getAuthState } from '../../auth/store';
import { routePattern, trackPage } from '../../lib/analytics';
import { ROUTES } from './Router.constants';

export function Router() {
  const [router] = useState(() => createBrowserRouter(ROUTES));
  useEffect(() => {
    const report = () => trackPage(routePattern(router.state.matches), getAuthState().user?.demo === true);
    report();
    return router.subscribe((state) => {
      if (state.navigation.state === 'idle') report();
    });
  }, [router]);
  return <RouterProvider router={router} />;
}
