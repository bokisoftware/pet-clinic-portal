import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../api/client'
import { renderWithProviders } from '../../test-utils/render'
import { LoginForm } from './LoginForm'

describe('LoginForm', () => {
  it('requires both fields before submitting', async () => {
    const onSubmit = vi.fn()
    renderWithProviders(<LoginForm onSubmit={onSubmit} />)
    await userEvent.click(screen.getByTestId('login-button'))
    expect(await screen.findByText('Email is required')).toBeInTheDocument()
    expect(screen.getByText('Password is required')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits the typed credentials', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    renderWithProviders(<LoginForm onSubmit={onSubmit} />)
    await userEvent.type(screen.getByTestId('email-input'), 'mia@example.com')
    await userEvent.type(screen.getByTestId('password-input'), 'Passw0rd!')
    await userEvent.click(screen.getByTestId('login-button'))
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ email: 'mia@example.com', password: 'Passw0rd!' }),
    )
  })

  it('shows a friendly message on 401 and a generic one otherwise', async () => {
    const onSubmit = vi.fn().mockRejectedValueOnce(new ApiError(401, 'UNAUTHORIZED', 'Invalid credentials'))
    renderWithProviders(<LoginForm onSubmit={onSubmit} />)
    await userEvent.type(screen.getByTestId('email-input'), 'a@b.c')
    await userEvent.type(screen.getByTestId('password-input'), 'x')
    await userEvent.click(screen.getByTestId('login-button'))
    expect(await screen.findByTestId('login-error')).toHaveTextContent('Email or password is incorrect.')
    onSubmit.mockRejectedValueOnce(new Error('network'))
    await userEvent.click(screen.getByTestId('login-button'))
    expect(await screen.findByTestId('login-error')).toHaveTextContent('Login failed. Try again.')
  })
})
