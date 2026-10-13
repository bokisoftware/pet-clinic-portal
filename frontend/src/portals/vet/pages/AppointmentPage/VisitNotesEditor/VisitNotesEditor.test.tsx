import { describe, expect, it } from 'vitest'
import { toDraft } from './VisitNotesEditor'

describe('VisitNotesEditor', () => {
  it('maps a structured draft into editable strings', () => {
    expect(
      toDraft({
        diagnosis: 'Otitis',
        medications: [{ name: 'Drops', dosage: '5/day', durationDays: 7 }],
        followUpAt: '2026-07-01',
      }),
    ).toEqual({
      diagnosis: 'Otitis',
      medications: [{ name: 'Drops', dosage: '5/day', durationDays: '7' }],
      followUpAt: '2026-07-01',
    })
    expect(toDraft({ diagnosis: 'x', medications: [] }).followUpAt).toBe('')
  })
})
