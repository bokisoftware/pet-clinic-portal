import { createElement } from 'react';
import { Navigate, type RouteObject } from 'react-router';
import { ManagerGate } from '../../app/Router/ManagerGate';
import { RoleGate } from '../../app/Router/RoleGate';
import { CampaignDetailPage } from '../admin/pages/CampaignDetailPage';
import { CampaignEditorPage } from '../admin/pages/CampaignEditorPage';
import { CampaignsPage } from '../admin/pages/CampaignsPage';
import { AppointmentPage } from './pages/AppointmentPage';
import { BillingPage } from './pages/BillingPage';
import { ClinicSettingsPage } from './pages/ClinicSettingsPage';
import { InboxPage } from './pages/InboxPage';
import { PatientDetailPage } from './pages/PatientDetailPage';
import { PatientsPage } from './pages/PatientsPage';
import { SchedulePage } from './pages/SchedulePage';
import { TodayPage } from './pages/TodayPage';
import { VetShell } from './VetShell';

export const vetRoutes: RouteObject[] = [
  {
    element: createElement(RoleGate, { role: 'vet' }),
    children: [
      {
        Component: VetShell,
        children: [
          { index: true, element: createElement(Navigate, { to: 'today', replace: true }) },
          { path: 'today', Component: TodayPage },
          { path: 'billing', Component: BillingPage },
          { path: 'schedule', Component: SchedulePage },
          { path: 'appointments/:appointmentId', Component: AppointmentPage },
          { path: 'inbox', Component: InboxPage },
          { path: 'inbox/:conversationId', Component: InboxPage },
          { path: 'patients', Component: PatientsPage },
          { path: 'patients/:petId', Component: PatientDetailPage },
          { path: 'settings', Component: ClinicSettingsPage },
          {
            element: createElement(ManagerGate),
            children: [
              { path: 'campaigns', Component: CampaignsPage },
              { path: 'campaigns/new', Component: CampaignEditorPage },
              { path: 'campaigns/:campaignId', Component: CampaignDetailPage },
              { path: 'campaigns/:campaignId/edit', Component: CampaignEditorPage },
            ],
          },
        ],
      },
    ],
  },
];
