import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../../../api/client'
import { renderWithProviders } from '../../../../../test-utils/render'
import { AddRecordDialog, toRecordInput } from './AddRecordDialog'

const base = { occurredAt: '2026-06-15T10:00', kg: '', name: '', dosage: '', durationDays: '', text: '' }

describe('AddRecordDialog', () => {
  it('maps each owner kind to its API payload', () => {
    expect(toRecordInput({ ...base, kind: 'weight', kg: '32.5' })).toMatchObject({
      kind: 'weight',
      data: { kg: 32.5 },
    })
    expect(
      toRecordInput({ ...base, kind: 'medication', name: ' Drops ', dosage: '5/day', durationDays: '7' }),
    ).toMatchObject({
      kind: 'medication',
      data: { name: 'Drops', dosage: '5/day', durationDays: 7 },
    })
    expect(toRecordInput({ ...base, kind: 'medication', name: 'Drops', dosage: '5/day' }).data).toEqual({
      name: 'Drops',
      dosage: '5/day',
    })
    expect(toRecordInput({ ...base, kind: 'note', text: ' Itchy ' })).toMatchObject({
      kind: 'note',
      data: { text: 'Itchy' },
    })
  })

  it('switches fields with the kind and validates before submitting', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    renderWithProviders(<AddRecordDialog open onSubmit={onSubmit} onClose={vi.fn()} />)
    expect(screen.getByTestId('record-kg-input')).toBeInTheDocument()
    await userEvent.click(screen.getByTestId('save-record-button'))
    expect(await screen.findByText('Weight is required')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByTestId('record-kind-select'), 'note')
    expect(screen.queryByTestId('record-kg-input')).not.toBeInTheDocument()
    await userEvent.type(screen.getByTestId('record-note-input'), 'Ate well')
    await userEvent.click(screen.getByTestId('save-record-button'))
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'note', data: { text: 'Ate well' } }),
      ),
    )
  })

  it('shows API field errors on the matching field', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(
        new ApiError(400, 'VALIDATION_ERROR', 'bad', [
          { path: 'occurredAt', message: 'Cannot be in the future' },
        ]),
      )
    renderWithProviders(<AddRecordDialog open onSubmit={onSubmit} onClose={vi.fn()} />)
    await userEvent.type(screen.getByTestId('record-kg-input'), '30')
    await userEvent.click(screen.getByTestId('save-record-button'))
    expect(await screen.findByText('Cannot be in the future')).toBeInTheDocument()
  })
})
