import { metrics } from '@opentelemetry/api';

export type MetricSources = {
  outboxPending: () => Promise<number>;
  aiToday: () => Promise<{ calls: number; costUsd: number }>;
};

export function registerMetrics(sources: MetricSources): void {
  const meter = metrics.getMeter('petportal-api');
  const pending = meter.createObservableGauge('petportal_outbox_pending', {
    description: 'Domain events written to the outbox and not yet published to Kafka',
  });
  const calls = meter.createObservableGauge('petportal_ai_calls_today', {
    description: 'Chat, embedding and rerank calls to the model provider since midnight UTC',
  });
  const cost = meter.createObservableGauge('petportal_ai_cost_usd_today', {
    description: 'What the model provider charged since midnight UTC, in US dollars',
    unit: 'USD',
  });
  meter.addBatchObservableCallback(
    async (result) => {
      const [backlog, spend] = await Promise.all([sources.outboxPending(), sources.aiToday()]);
      result.observe(pending, backlog);
      result.observe(calls, spend.calls);
      result.observe(cost, spend.costUsd);
    },
    [pending, calls, cost],
  );
}
