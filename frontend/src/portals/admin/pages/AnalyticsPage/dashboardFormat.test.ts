import { describe, expect, it } from 'vitest';
import type { AnalyticsKpi } from '../../../../api/types';
import {
  changeTone,
  formatChange,
  formatCount,
  formatKpiValue,
  formatMoney,
  hourLabel,
  parsePeriod,
  periodLabel,
} from './dashboardFormat';

const kpi: AnalyticsKpi = {
  id: 'appointments',
  label: 'Appointments',
  unit: 'count',
  value: 12,
  previous: 10,
  change: 0.2,
  currency: null,
  platformWide: false,
};

describe('dashboardFormat', () => {
  it('reads the period from the URL with 30 days as the default', () => {
    expect(parsePeriod('12m')).toBe('12m');
    expect(parsePeriod('7d')).toBe('30d');
    expect(parsePeriod(null)).toBe('30d');
    expect(periodLabel('90d')).toBe('90 days');
  });

  it('formats counts, money and rates the way the tiles show them', () => {
    expect(formatCount(9_999)).toBe('9,999');
    expect(formatCount(12_400)).toBe('12.4K');
    expect(formatMoney(123_456, 'EUR')).toBe('€1,235');
    expect(formatMoney(2_500_000_00, 'USD')).toBe('$2.5M');
    expect(formatKpiValue({ ...kpi, value: null })).toBe('No data');
    expect(formatKpiValue({ ...kpi, unit: 'rate', value: 0.1234 })).toBe('12.3%');
    expect(formatKpiValue({ ...kpi, unit: 'money', currency: null, value: 500 })).toBe('€5');
    expect(hourLabel(9)).toBe('09');
  });

  it('signs the change and colours it by whether up is good', () => {
    expect(formatChange(kpi)).toBe('+20%');
    expect(formatChange({ ...kpi, change: -0.051 })).toBe('−5%');
    expect(formatChange({ ...kpi, change: 0 })).toBe('0%');
    expect(formatChange({ ...kpi, change: null })).toBeNull();
    expect(formatChange({ ...kpi, unit: 'rate', change: 0.0123 })).toBe('+1.2 pts');
    expect(changeTone(kpi)).toBe('good');
    expect(changeTone({ ...kpi, change: -0.2 })).toBe('bad');
    expect(changeTone({ ...kpi, id: 'no_show_rate', change: 0.01 })).toBe('bad');
    expect(changeTone({ ...kpi, id: 'ai_requests' })).toBe('flat');
    expect(changeTone({ ...kpi, change: 0 })).toBe('flat');
  });
});
