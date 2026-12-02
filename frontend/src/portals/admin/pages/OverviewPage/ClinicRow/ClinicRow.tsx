import './ClinicRow.css';
import Link from '@mui/material/Link';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router';
import {
  getAnalyticsDashboardOptions,
  getClinicBriefingOptions,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../../../api/queryClient';
import { adminPath } from '../../../../../app/paths';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { analyticsScope, formatKpiValue } from '../../AnalyticsPage/AnalyticsPage.helpers';
import type { Clinic } from '../../../../../api/generated';

const TONE = { good: 'success', watch: 'warning', bad: 'error' } as const;

const PERIOD_FIGURES = [
  { id: 'appointments', label: 'Appointments' },
  { id: 'no_show_rate', label: 'No-shows' },
] as const;

const FIGURES = [
  { id: 'outstanding', label: 'Unpaid' },
  { id: 'drafts', label: 'Drafts' },
] as const;

function figureValue(value: string): string {
  return value.split(' (')[0] ?? value;
}

export type Props = { clinic: Pick<Clinic, 'id' | 'name'>; withFigures: boolean; params: URLSearchParams };

export function ClinicRow({ clinic, withFigures, params }: Props) {
  const period = useQuery({
    ...getAnalyticsDashboardOptions({ query: analyticsScope(params, clinic.id) }),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
  const kpis = new Map((period.data?.kpis ?? []).map((kpi) => [kpi.id, kpi]));
  const query = useQuery({
    ...getClinicBriefingOptions({ path: { id: clinic.id } }),
    enabled: withFigures,
    staleTime: 10 * 60 * 1000,
    meta: MANUAL_REFRESH,
  });
  const facts = new Map((query.data?.facts ?? []).map((fact) => [fact.id, fact]));
  return (
    <li className="clinic-row" data-testid="overview-clinic">
      <Link component={RouterLink} to={adminPath.clinic(clinic.id)} className="name" underline="hover">
        {clinic.name}
      </Link>
      {PERIOD_FIGURES.map((figure) => {
        const kpi = kpis.get(figure.id);
        return (
          <div key={figure.id} className="figure" data-testid={`overview-period-${figure.id}`}>
            <Typography variant="caption" className="label">
              {figure.label}
            </Typography>
            <Typography variant="body2" className="value">
              {period.isPending && <Skeleton variant="text" width={48} />}
              {!period.isPending && (kpi ? formatKpiValue(kpi) : '–')}
            </Typography>
          </div>
        );
      })}
      {withFigures &&
        FIGURES.map((figure) => {
          const fact = facts.get(figure.id);
          return (
            <div key={figure.id} className="figure" data-testid={`overview-${figure.id}`}>
              <Typography variant="caption" className="label">
                {figure.label}
              </Typography>
              <Typography variant="body2" className="value">
                {query.isPending && <Skeleton variant="text" width={48} />}
                {!query.isPending && !fact && '–'}
                {fact && fact.tone !== 'good' && (
                  <StatusDot label="" tone={TONE[fact.tone]} className="tone" />
                )}
                {fact && figureValue(fact.value)}
              </Typography>
            </div>
          );
        })}
    </li>
  );
}
