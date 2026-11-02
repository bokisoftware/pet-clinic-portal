import './AnalyticsPage.css';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import { useSearchParams } from 'react-router';
import { errorMessage } from '../../../../api/client';
import { useAdminClinics } from '../../../../api/hooks/useAdmin';
import { useAskAdmin } from '../../../../api/hooks/useAnalytics';
import type { AdminAnswer } from '../../../../api/types';
import { PageHeader } from '../../../../components/PageHeader';
import { toShortId, toUuid } from '../../../../lib/ids';
import { FilterMenu } from '../../components/FilterMenu';
import { AnswerCard } from './AnswerCard';
import { QuestionComposer } from './QuestionComposer';

export type AnalyticsEntry = { id: number; question: string; scope: string; answer: AdminAnswer | null };

export function AnalyticsPage() {
  const clinics = useAdminClinics();
  const ask = useAskAdmin();
  const [params] = useSearchParams();
  const [entries, setEntries] = useState<AnalyticsEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const clinicParam = params.get('clinic');
  const clinic = clinicParam ? clinics.data?.find((c) => c.id === toUuid(clinicParam)) : undefined;
  const clinicName = (id: string) => clinics.data?.find((c) => c.id === id)?.name;

  async function askQuestion(text: string): Promise<boolean> {
    const question = text.trim();
    if (!question || ask.isPending) return false;
    setError(null);
    const id = Date.now();
    setEntries((list) => [{ id, question, scope: clinic?.name ?? 'All clinics', answer: null }, ...list]);
    try {
      const answer = await ask.mutateAsync(clinic ? { question, clinicId: clinic.id } : { question });
      setEntries((list) => list.map((entry) => (entry.id === id ? { ...entry, answer } : entry)));
      return true;
    } catch (err) {
      setEntries((list) => list.filter((entry) => entry.id !== id));
      setError(errorMessage(err, 'The question could not be answered. Try again.'));
      return false;
    }
  }

  return (
    <section className="analytics-page" data-testid="analytics-page">
      <PageHeader
        title="Analytics"
        actions={
          <FilterMenu
            param="clinic"
            label="Clinic"
            allLabel="All clinics"
            options={(clinics.data ?? []).map((c) => ({ value: toShortId(c.id), label: c.name }))}
            testId="analytics-clinic-filter"
          />
        }
      />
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
    </section>
  );
}
