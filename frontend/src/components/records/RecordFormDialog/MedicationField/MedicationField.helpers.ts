import type { Medication } from '../../../../api/generated';

export function detail(product: Medication): string {
  return [product.activeSubstances.join(', '), product.form, product.category].filter(Boolean).join(' · ');
}
