import './AnalyticsPage.css';
import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useSearchParams } from 'react-router';
import { errorMessage } from '../../../../api/client';
import type { ClinicDataAnswer } from '../../../../api/generated/portal';
import { PageHeader } from '../../../../components/PageHeader';
import { toShortId, toUuid } from '../../../../lib/ids';
import { FilterMenu } from '../../components/FilterMenu';
import { AnswerCard } from './AnswerCard';
import { DashboardView } from './DashboardView';
import { parsePeriod } from './dashboardFormat';
import { InsightsCard } from './InsightsCard';
import { PeriodToggle } from './PeriodToggle';
import { QuestionComposer } from './QuestionComposer';
import { useQuery, keepPreviousData, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  listAllClinicsOptions,
  askClinicDataMutation,
  getAnalyticsDashboardOptions,
  getAnalyticsInsightsOptions,
  getAnalyticsInsightsQueryKey,
} from '../../../../api/generated/portal/@tanstack/react-query.gen';
import { getAnalyticsInsights } from '../../../../api/generated/portal';
import { MANUAL_REFRESH, NO_REFRESH } from '../../../../api/queryClient';

export type AnalyticsEntry = { id: number; question: string; scope: string; answer: ClinicDataAnswer | null };

function figureElement(figure: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    `.kpi-tile[data-figure="${figure}"], .chart-card[data-figure="${figure}"]`,
  );
}

export function AnalyticsPage() {
  const clinics = useQuery(listAllClinicsOptions());
  const queryClient = useQueryClient();
  const ask = useMutation({ ...askClinicDataMutation(), meta: NO_REFRESH });
  const [params] = useSearchParams();
  const [entries, setEntries] = useState<AnalyticsEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const consoleRef = useRef<HTMLDivElement>(null);
  const clinicParam = params.get('clinic');
  const period = parsePeriod(params.get('period'));
  const clinic = clinicParam ? clinics.data?.find((c) => c.id === toUuid(clinicParam)) : undefined;
  const scopeReady = !clinicParam || !clinics.isPending;
  const scope = { query: clinic ? { clinicId: clinic.id, period } : { period } };
  const dashboard = useQuery({
    ...getAnalyticsDashboardOptions(scope),
    enabled: scopeReady,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
  const insights = useQuery({
    ...getAnalyticsInsightsOptions(scope),
    enabled: scopeReady,
    staleTime: 10 * 60 * 1000,
    retry: false,
    meta: MANUAL_REFRESH,
  });
  const regenerate = useMutation({
    mutationFn: async () => (await getAnalyticsInsights({ query: { ...scope.query, refresh: true } })).data,
    meta: NO_REFRESH,
    onSuccess: (fresh) => queryClient.setQueryData(getAnalyticsInsightsQueryKey(scope), fresh),
  });
  const clinicName = (id: string) => clinics.data?.find((c) => c.id === id)?.name;

  async function askQuestion(text: string): Promise<boolean> {
    const question = text.trim();
    if (!question || ask.isPending) return false;
    setError(null);
    const id = Date.now();
    setEntries((list) => [{ id, question, scope: clinic?.name ?? 'All clinics', answer: null }, ...list]);
    try {
      const answer = await ask.mutateAsync({
        body: clinic ? { question, clinicId: clinic.id } : { question },
      });
      setEntries((list) => list.map((entry) => (entry.id === id ? { ...entry, answer } : entry)));
      return true;
    } catch (err) {
      setEntries((list) => list.filter((entry) => entry.id !== id));
      setError(errorMessage(err, 'The question could not be answered. Try again.'));
      return false;
    }
  }

  function selectFigure(figure: string) {
    setHighlight(figure);
    figureElement(figure)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }

  function askFollowUp(question: string) {
    consoleRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    void askQuestion(question);
  }

  return (
    <section className="analytics-page" data-testid="analytics-page">
      <PageHeader
        title="Analytics"
        actions={
          <>
            <FilterMenu
              param="clinic"
              label="Clinic"
              allLabel="All clinics"
              options={(clinics.data ?? [])
                .filter((c) => !c.demoSandbox)
                .map((c) => ({ value: toShortId(c.id), label: c.name }))}
              testId="analytics-clinic-filter"
            />
            <PeriodToggle />
          </>
        }
      />
      <DashboardView
        dashboard={dashboard.data}
        loading={!scopeReady || dashboard.isPending}
        error={dashboard.isError}
        stale={dashboard.isPlaceholderData}
        onRetry={() => void dashboard.refetch()}
        highlight={highlight}
        insights={
          <InsightsCard
            insights={insights.data}
            loading={!scopeReady || insights.isPending}
            error={insights.isError}
            regenerating={regenerate.isPending}
            regenerateFailed={regenerate.isError}
            onRetry={() => void insights.refetch()}
            onRegenerate={() => regenerate.mutate()}
            highlight={highlight}
            onSelect={selectFigure}
            onAsk={askFollowUp}
            askDisabled={ask.isPending}
          />
        }
      />
      <Box className="console-section" ref={consoleRef}>
        <Typography variant="h6" component="h2" className="console-title">
          Ask a question
        </Typography>
        <Stack className="console">
          <QuestionComposer busy={ask.isPending} onAsk={askQuestion} />
          {error && (
            <Alert severity="error" onClose={() => setError(null)} data-testid="analytics-error">
              {error}
            </Alert>
          )}
          {entries.map((entry) => (
            <AnswerCard key={entry.id} entry={entry} clinicName={clinicName} />
          ))}
        </Stack>
      </Box>
    </section>
  );
}
