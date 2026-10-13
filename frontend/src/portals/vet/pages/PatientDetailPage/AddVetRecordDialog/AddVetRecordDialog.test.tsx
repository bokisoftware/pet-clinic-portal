import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../test-utils/render'
import { AddVetRecordDialog, toVetRecordInput, type VetRecordValues } from './AddVetRecordDialog'

const base: VetRecordValues = {
  kind: 'vaccination',
  occurredAt: '2026-06-15T10:00',
  kg: '',
  vaccine: '',
  nextDueAt: '',
  name: '',
  dosage: '',
  durationDays: '',
  diagnosis: '',
  medications: [],
  followUpAt: '',
  text: '',
}

describe('AddVetRecordDialog', () => {
  it('maps vaccination and visit kinds including optional dates and medication rows', () => {
    expect(toVetRecordInput({ ...base, vaccine: ' Rabies ', nextDueAt: '2027-06-15' })).toMatchObject({
      kind: 'vaccination',
      data: { vaccine: 'Rabies', nextDueAt: '2027-06-15' },
    })
    expect(toVetRecordInput({ ...base, vaccine: 'Rabies' }).data).toEqual({ vaccine: 'Rabies' })
    expect(
      toVetRecordInput({
        ...base,
        kind: 'visit',
        diagnosis: 'Otitis',
        medications: [{ name: 'Drops', dosage: '5/day', durationDays: '7' }],
        followUpAt: '2026-06-29',
      }),
    ).toMatchObject({
      kind: 'visit',
      data: {
        diagnosis: 'Otitis',
        medications: [{ name: 'Drops', dosage: '5/day', durationDays: 7 }],
        followUpAt: '2026-06-29',
      },
    })
  })

  it('adds and removes medication rows and submits a visit', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    renderWithProviders(<AddVetRecordDialog open onSubmit={onSubmit} onClose={vi.fn()} />)
    await userEvent.selectOptions(screen.getByTestId('record-kind-select'), 'visit')
    await userEvent.type(screen.getByTestId('record-diagnosis-input'), 'Otitis externa')
    await userEvent.click(screen.getByTestId('add-medication-button'))
    await userEvent.click(screen.getByTestId('add-medication-button'))
    expect(screen.getAllByTestId('visit-medication-row')).toHaveLength(2)
    await userEvent.click(screen.getAllByTestId('remove-medication-button')[1]!)
    expect(screen.getAllByTestId('visit-medication-row')).toHaveLength(1)
    await userEvent.type(screen.getByTestId('visit-medication-name-input'), 'Otic drops')
    await userEvent.type(screen.getByTestId('visit-medication-dosage-input'), '5 drops twice daily')
    await userEvent.type(screen.getByTestId('visit-medication-days-input'), '7')
    await userEvent.click(screen.getByTestId('save-record-button'))
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'visit',
          data: expect.objectContaining({
            diagnosis: 'Otitis externa',
            medications: [{ name: 'Otic drops', dosage: '5 drops twice daily', durationDays: 7 }],
          }),
        }),
      ),
    )
  })
})
