import { createElement } from 'react';
import type { RouteObject } from 'react-router';
import { RoleGate } from '../../app/Router/RoleGate';
import { ActivatePage } from '../../pages/ActivatePage';
import { OwnerLoginPage } from '../../pages/OwnerLoginPage';
import { RegisterPage } from '../../pages/RegisterPage';
import { OwnerShell } from './OwnerShell';
import { AccountPage } from './pages/AccountPage';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { AssistantPage } from './pages/AssistantPage';
import { BookAppointmentPage } from './pages/BookAppointmentPage';
import { HomePage } from './pages/HomePage';
import { InvoiceDetailPage } from './pages/InvoiceDetailPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { MessagesPage } from './pages/MessagesPage';
import { PetDetailPage } from './pages/PetDetailPage';
import { PetListPage } from './pages/PetListPage';

export const ownerRoutes: RouteObject[] = [
  { index: true, Component: OwnerLoginPage },
  { path: 'register', Component: RegisterPage },
  { path: 'activate', Component: ActivatePage },
  {
    element: createElement(RoleGate, { role: 'owner' }),
    children: [
      {
        Component: OwnerShell,
        children: [
          { path: 'home', Component: HomePage },
          { path: 'pets', Component: PetListPage },
          { path: 'pets/:petId', Component: PetDetailPage },
          { path: 'appointments', Component: AppointmentsPage },
          { path: 'appointments/new', Component: BookAppointmentPage },
          { path: 'invoices', Component: InvoicesPage },
          { path: 'invoices/:invoiceId', Component: InvoiceDetailPage },
          { path: 'messages', Component: MessagesPage },
          { path: 'messages/:conversationId', Component: MessagesPage },
          { path: 'assistant', Component: AssistantPage },
          { path: 'assistant/:conversationId', Component: AssistantPage },
          { path: 'account', Component: AccountPage },
        ],
      },
    ],
  },
];
