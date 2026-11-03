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

export const adminRoutes: RouteObject[] = [
  {
    element: createElement(RoleGate, { role: 'admin' }),
    children: [
      {
        Component: AdminShell,
        children: [
          { index: true, element: createElement(Navigate, { to: 'clinics', replace: true }) },
          { path: 'overview', Component: OverviewPage },
          { path: 'clinics', Component: ClinicsPage },
          { path: 'clinics/:clinicId', Component: ClinicDetailPage },
          { path: 'knowledge', Component: KnowledgePage },
          { path: 'knowledge/:articleId', Component: ArticleEditorPage },
          { path: 'analytics', Component: AnalyticsPage },
          { path: 'campaigns', Component: CampaignsPage },
          { path: 'campaigns/new', Component: CampaignEditorPage },
          { path: 'campaigns/:campaignId', Component: CampaignDetailPage },
          { path: 'campaigns/:campaignId/edit', Component: CampaignEditorPage },
          { path: 'administrators', Component: AdministratorsPage },
        ],
      },
    ],
  },
];
