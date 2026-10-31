import { Type, type Static } from '@sinclair/typebox'
import { Value } from '@sinclair/typebox/value'

const InvoicePage = Type.Object({
  items: Type.Array(
    Type.Object({
      number: Type.String(),
      status: Type.String(),
      totalCents: Type.Union([Type.Number(), Type.String()]),
      currency: Type.String(),
      issuedAt: Type.Union([Type.String(), Type.Null()]),
      paidAt: Type.Union([Type.String(), Type.Null()]),
      createdAt: Type.String(),
    }),
  ),
})

export type InvoiceFact = {
  number: string
  status: string
  total: string
  issuedAt: string | null
  paidAt: string | null
}

export interface InvoiceSource {
  recentForPet(petId: string): Promise<InvoiceFact[]>
}

export const NO_INVOICES: InvoiceSource = { recentForPet: async () => [] }

export type BillingLogger = { warn: (obj: object, msg?: string) => void }

export function formatAmount(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100)
}

export function toInvoiceFacts(page: Static<typeof InvoicePage>): InvoiceFact[] {
  return page.items
    .filter((invoice) => invoice.status !== 'draft' && invoice.status !== 'void')
    .map((invoice) => ({
      number: invoice.number,
      status: invoice.status,
      total: formatAmount(Number(invoice.totalCents), invoice.currency),
      issuedAt: invoice.issuedAt,
      paidAt: invoice.paidAt,
    }))
}

export class BillingHttpClient implements InvoiceSource {
  constructor(
    private readonly baseUrl: string,
    private readonly serviceToken: () => string,
    private readonly log: BillingLogger,
    private readonly timeoutMs = 3000,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async recentForPet(petId: string): Promise<InvoiceFact[]> {
    const url = `${this.baseUrl.replace(/\/$/, '')}/api/billing/invoices?petId=${encodeURIComponent(petId)}&pageSize=10`
    try {
      const response = await this.fetchFn(url, {
        headers: { authorization: `Bearer ${this.serviceToken()}` },
        signal: AbortSignal.timeout(this.timeoutMs),
      })
      if (!response.ok) {
        this.log.warn({ status: response.status, petId }, 'billing answered with an error')
        return []
      }
      const body: unknown = await response.json()
      if (!Value.Check(InvoicePage, body)) {
        this.log.warn({ petId }, 'billing sent an unexpected invoice page')
        return []
      }
      return toInvoiceFacts(body)
    } catch (error) {
      this.log.warn(
        { err: error instanceof Error ? error.message : String(error), petId },
        'billing unreachable',
      )
      return []
    }
  }
}
