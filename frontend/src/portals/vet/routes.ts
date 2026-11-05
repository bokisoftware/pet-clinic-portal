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
import { VET } from '../../app/paths';

export const vetRoutes: RouteObject[] = [
  {
    element: createElement(RoleGate, { role: 'vet' }),
    children: [
      {
        Component: VetShell,
        children: [
          { index: true, element: createElement(Navigate, { to: VET.today, replace: true }) },
          { path: VET.today, Component: TodayPage },
          { path: VET.billing, Component: BillingPage },
          { path: VET.schedule, Component: SchedulePage },
          { path: VET.appointment, Component: AppointmentPage },
          { path: VET.inbox, Component: InboxPage },
          { path: VET.conversation, Component: InboxPage },
          { path: VET.patients, Component: PatientsPage },
          { path: VET.patient, Component: PatientDetailPage },
          { path: VET.settings, Component: ClinicSettingsPage },
          {
            element: createElement(ManagerGate),
            children: [
              { path: VET.campaigns, Component: CampaignsPage },
              { path: VET.newCampaign, Component: CampaignEditorPage },
              { path: VET.campaign, Component: CampaignDetailPage },
              { path: VET.editCampaign, Component: CampaignEditorPage },
            ],
          },
        ],
      },
    ],
  },
];
