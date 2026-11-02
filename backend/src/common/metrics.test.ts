import { metrics } from '@opentelemetry/api';
import {
  AggregationTemporality,
  InMemoryMetricExporter,
  MeterProvider,
  PeriodicExportingMetricReader,
} from '@opentelemetry/sdk-metrics';
import { afterEach, describe, expect, it } from 'vitest';
import { registerMetrics } from './metrics.js';

describe('registerMetrics', () => {
  let provider: MeterProvider | undefined;

  afterEach(async () => {
    metrics.disable();
    await provider?.shutdown();
  });

  it('reports the outbox backlog and the AI spend of the day as gauges', async () => {
    const reader = new PeriodicExportingMetricReader({
      exporter: new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE),
      exportIntervalMillis: 60_000,
    });
    provider = new MeterProvider({ readers: [reader] });
    metrics.setGlobalMeterProvider(provider);

    registerMetrics({
      outboxPending: async () => 7,
      aiToday: async () => ({ calls: 42, costUsd: 0.25 }),
    });

    const { resourceMetrics } = await reader.collect();
    const observed = new Map(
      resourceMetrics.scopeMetrics
        .flatMap((scope) => scope.metrics)
        .map((metric) => [metric.descriptor.name, metric.dataPoints[0]?.value]),
    );
    expect(observed).toEqual(
      new Map([
        ['petportal_outbox_pending', 7],
        ['petportal_ai_calls_today', 42],
        ['petportal_ai_cost_usd_today', 0.25],
      ]),
    );
  });
});
