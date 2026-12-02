import { useAiFeature } from '../../../../hooks/useAiFeature';
import './AnalyticsPage.css';
import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { useSearchParams } from 'react-router';
import { errorMessage } from '../../../../api/problems';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { toShortId, toUuid } from '../../../../utils/ids';
import { FilterMenu } from '../../components/FilterMenu';
import { shownClinic, useDemoClinic } from '../../scope';
import { AnswerCard } from './AnswerCard';
import { DashboardView } from './DashboardView';
import { analyticsScope } from './AnalyticsPage.helpers';
import { InsightsCard } from './InsightsCard';
import { PeriodPicker } from '../../../../components/ui/PeriodPicker';
import { QuestionComposer } from './QuestionComposer';
import { useQuery, keepPreviousData, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  listAllClinicsOptions,
  askClinicDataMutation,
  getAnalyticsDashboardOptions,
  getAnalyticsInsightsOptions,
  getAnalyticsInsightsQueryKey,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { getAnalyticsInsights } from '../../../../api/generated';
import { MANUAL_REFRESH, NO_REFRESH } from '../../../../api/queryClient';
import { figureElement } from './AnalyticsPage.helpers';

import { markScenarioStep } from '../../../../lib/scenarios';
import type { ClinicDataAnswer, AnalyticsPeriod } from '../../../../api/generated';

export const WEEKDAYS = [
  { key: 1, label: 'Mon', title: 'Monday' },
  { key: 2, label: 'Tue', title: 'Tuesday' },
  { key: 3, label: 'Wed', title: 'Wednesday' },
  { key: 4, label: 'Thu', title: 'Thursday' },
  { key: 5, label: 'Fri', title: 'Friday' },
  { key: 6, label: 'Sat', title: 'Saturday' },
  { key: 7, label: 'Sun', title: 'Sunday' },
];

export type AnalyticsEntry = { id: number; question: string; scope: string; answer: ClinicDataAnswer | null };

export type ChangeTone = 'good' | 'bad' | 'flat';

export type AnalyticsScope = {
  clinicId?: string;
  period: AnalyticsPeriod;
  from?: string;
  to?: string;
};

export function AnalyticsPage() {
  const clinics = useQuery(listAllClinicsOptions());
  const demoClinic = useDemoClinic();
  const queryClient = useQueryClient();
  const ask = useMutation({ ...askClinicDataMutation(), meta: NO_REFRESH });
  const [params] = useSearchParams();
  const [entries, setEntries] = useState<AnalyticsEntry[]>([]);
  const [highlight, setHighlight] = useState<string | null>(null);
  const consoleRef = useRef<HTMLDivElement>(null);
  const clinicParam = params.get('clinic') ?? (demoClinic ? toShortId(demoClinic) : null);
  const clinic = clinicParam
    ? clinics.data?.find((candidate) => candidate.id === toUuid(clinicParam))
    : undefined;
  const scopeReady = !clinicParam || !clinics.isPending;
  const scope = { query: analyticsScope(params, clinic?.id) };
  const dashboard = useQuery({
    ...getAnalyticsDashboardOptions(scope),
    enabled: scopeReady,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
  const insightsOn = useAiFeature('analytics_insights');
  const questionsOn = useAiFeature('data_questions');
  const insights = useQuery({
    ...getAnalyticsInsightsOptions(scope),
    enabled: scopeReady && insightsOn,
    staleTime: 10 * 60 * 1000,
    retry: false,
    meta: MANUAL_REFRESH,
  });
  const regenerate = useMutation({
    mutationFn: async () => (await getAnalyticsInsights({ query: { ...scope.query, refresh: true } })).data,
    meta: NO_REFRESH,
    onSuccess: (fresh) => queryClient.setQueryData(getAnalyticsInsightsQueryKey(scope), fresh),
  });
  const clinicName = (id: string) => clinics.data?.find((candidate) => candidate.id === id)?.name;

  function askQuestion(text: string, onAnswered?: () => void) {
    const question = text.trim();
    if (!question || ask.isPending) return;
    const id = Date.now();
    setEntries((list) => [{ id, question, scope: clinic?.name ?? 'All clinics', answer: null }, ...list]);
    ask.mutate(
      { body: clinic ? { question, clinicId: clinic.id } : { question } },
      {
        onSuccess: (answer) => {
          setEntries((list) => list.map((entry) => (entry.id === id ? { ...entry, answer } : entry)));
          markScenarioStep('admin.asked');
          onAnswered?.();
        },
        onError: () => setEntries((list) => list.filter((entry) => entry.id !== id)),
      },
    );
  }

  function selectFigure(figure: string) {
    setHighlight(figure);
    figureElement(figure)?.scrollIntoView?.({ block: 'center' });
  }

  function askFollowUp(question: string) {
    consoleRef.current?.scrollIntoView?.({ block: 'start' });
    askQuestion(question);
  }

  return (
    <section className="analytics-page" data-testid="analytics-page">
      <PageHeader
        title="Analytics"
        actions={
          <>
            {demoClinic === null && (
              <FilterMenu
                param="clinic"
                label="Clinic"
                allLabel="All clinics"
                options={(clinics.data ?? [])
                  .filter(shownClinic(demoClinic))
                  .map((choice) => ({ value: toShortId(choice.id), label: choice.name }))}
                testId="analytics-clinic-filter"
              />
            )}
            <PeriodPicker />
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
          insightsOn && (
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
          )
        }
      />
      {questionsOn && (
        <Box className="console-section" ref={consoleRef}>
          <Stack className="console">
            <QuestionComposer busy={ask.isPending} onAsk={askQuestion} />
            {ask.isError && (
              <Alert severity="error" onClose={ask.reset} data-testid="analytics-error">
                {errorMessage(ask.error, 'The question could not be answered. Try again.')}
              </Alert>
            )}
            {entries.map((entry) => (
              <AnswerCard key={entry.id} entry={entry} clinicName={clinicName} />
            ))}
          </Stack>
        </Box>
      )}
    </section>
  );
}
