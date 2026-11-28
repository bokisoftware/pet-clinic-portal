import { createElement } from 'react';
import type { RouteObject } from 'react-router';
import { RoleGate } from '../../app/Router/RoleGate';
import { ActivatePage } from '../../pages/ActivatePage';
import { OwnerLoginPage } from '../../pages/OwnerLoginPage';
import { RegisterPage } from '../../pages/RegisterPage';
import { OwnerShell } from './OwnerShell';
import { AccountPage } from './pages/AccountPage';
import { ArticlePage } from './pages/ArticlePage';
import { ArticlesPage } from './pages/ArticlesPage';
import { AppointmentPage } from './pages/AppointmentPage';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { AssistantPage } from './pages/AssistantPage';
import { BookAppointmentPage } from './pages/BookAppointmentPage';
import { HomePage } from './pages/HomePage';
import { InvoiceDetailPage } from './pages/InvoiceDetailPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { MessagesPage } from './pages/MessagesPage';
import { PayInvoicePage } from './pages/PayInvoicePage';
import { PetDetailPage } from './pages/PetDetailPage';
import { PetListPage } from './pages/PetListPage';
import { OWNER } from '../../app/paths';

export const ownerRoutes: RouteObject[] = [
  { index: true, Component: OwnerLoginPage },
  { path: OWNER.register, Component: RegisterPage },
  { path: OWNER.activate, Component: ActivatePage },
  {
    element: createElement(RoleGate, { role: 'owner' }),
    children: [
      {
        Component: OwnerShell,
        children: [
          { path: OWNER.home, Component: HomePage },
          { path: OWNER.pets, Component: PetListPage },
          { path: OWNER.pet, Component: PetDetailPage },
          { path: OWNER.appointments, Component: AppointmentsPage },
          { path: OWNER.book, Component: BookAppointmentPage },
          { path: OWNER.appointment, Component: AppointmentPage },
          { path: OWNER.invoices, Component: InvoicesPage },
          { path: OWNER.invoice, Component: InvoiceDetailPage },
          { path: OWNER.payInvoice, Component: PayInvoicePage },
          { path: OWNER.messages, Component: MessagesPage },
          { path: OWNER.conversation, Component: MessagesPage },
          { path: OWNER.assistant, Component: AssistantPage },
          { path: OWNER.chat, Component: AssistantPage },
          { path: OWNER.articles, Component: ArticlesPage },
          { path: OWNER.article, Component: ArticlePage },
          { path: OWNER.account, Component: AccountPage },
        ],
      },
    ],
  },
];
