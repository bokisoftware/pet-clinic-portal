import './Router.css';
import { useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { ROUTES } from './Router.constants';

export function Router() {
  const [router] = useState(() => createBrowserRouter(ROUTES));
  return <RouterProvider router={router} />;
}
