import { createElement } from 'react';
import { Navigate, type RouteObject } from 'react-router';
import { RoleGate } from '../../app/Router/RoleGate';
import { AdminShell } from './AdminShell';
import { AdministratorsPage } from './pages/AdministratorsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { CampaignDetailPage } from './pages/CampaignDetailPage';
import { CampaignEditorPage } from './pages/CampaignEditorPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { ArticleEditorPage } from './pages/ArticleEditorPage';
import { ClinicDetailPage } from './pages/ClinicDetailPage';
import { ClinicsPage } from './pages/ClinicsPage';
import { KnowledgePage } from './pages/KnowledgePage';
import { OverviewPage } from './pages/OverviewPage';
import { SettingsPage } from './pages/SettingsPage';
import { ADMIN } from '../../app/paths';

export const adminRoutes: RouteObject[] = [
  {
    element: createElement(RoleGate, { role: 'admin' }),
    children: [
      {
        Component: AdminShell,
        children: [
          { index: true, element: createElement(Navigate, { to: ADMIN.clinics, replace: true }) },
          { path: ADMIN.overview, Component: OverviewPage },
          { path: ADMIN.clinics, Component: ClinicsPage },
          { path: ADMIN.clinic, Component: ClinicDetailPage },
          { path: ADMIN.knowledge, Component: KnowledgePage },
          { path: ADMIN.article, Component: ArticleEditorPage },
          { path: ADMIN.analytics, Component: AnalyticsPage },
          { path: ADMIN.campaigns, Component: CampaignsPage },
          { path: ADMIN.newCampaign, Component: CampaignEditorPage },
          { path: ADMIN.campaign, Component: CampaignDetailPage },
          { path: ADMIN.editCampaign, Component: CampaignEditorPage },
          { path: ADMIN.administrators, Component: AdministratorsPage },
          { path: ADMIN.settings, Component: SettingsPage },
        ],
      },
    ],
  },
];
