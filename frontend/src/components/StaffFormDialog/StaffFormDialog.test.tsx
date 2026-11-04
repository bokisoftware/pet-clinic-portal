import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import type { StaffMember } from '../../api/generated/portal';
import { renderRoute } from '../../test-utils/router';
import { StaffFormDialog } from '.';
import { splitSpecialties, toCreateStaffInput, toUpdateStaffInput } from './StaffFormDialog';

describe('StaffFormDialog mapping', () => {
  it('splits and trims comma-separated specialties', () => {
    expect(splitSpecialties(' surgery, dentistry ,, ')).toEqual(['surgery', 'dentistry']);
    expect(splitSpecialties('')).toEqual([]);
  });

  it('builds create and update bodies', () => {
    const v = {
      email: ' New@X.com ',
      password: 'Passw0rd!',
      displayName: ' Dr New ',
      specialties: 'exotics',
      isManager: true,
    };
    expect(toCreateStaffInput(v)).toEqual({
      email: 'New@X.com',
      password: 'Passw0rd!',
      displayName: 'Dr New',
      specialties: ['exotics'],
      isManager: true,
    });
    expect(toUpdateStaffInput(v)).toEqual({ displayName: 'Dr New', specialties: ['exotics'] });
  });
});

const staff: StaffMember = {
  id: 'v2',
  displayName: 'Dr Ben',
  specialties: ['surgery', 'dentistry'],
};

describe('StaffFormDialog', { timeout: 20000 }, () => {
  it('validates required fields and password length before creating', async () => {
    const onCreate = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    const { user } = renderRoute(
      <StaffFormDialog open onCreate={onCreate} onUpdate={vi.fn()} onClose={onClose} />,
    );
    expect(screen.getByRole('heading', { name: 'New staff member' })).toBeInTheDocument();
    await user.click(screen.getByTestId('save-staff-button'));
    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    await user.type(screen.getByTestId('staff-name-input'), 'Dr New');
    await user.type(screen.getByTestId('staff-email-input'), 'new@test.com');
    await user.type(screen.getByTestId('staff-password-input'), 'short');
    await user.click(screen.getByTestId('save-staff-button'));
    expect(await screen.findByText('At least 8 characters')).toBeInTheDocument();
    await user.type(screen.getByTestId('staff-password-input'), 'enough!');
    await user.type(screen.getByTestId('staff-specialties-input'), 'exotics, birds');
    await user.click(screen.getByTestId('staff-manager-switch'));
    await user.click(screen.getByTestId('save-staff-button'));
    await waitFor(() =>
      expect(onCreate).toHaveBeenCalledWith({
        email: 'new@test.com',
        password: 'shortenough!',
        displayName: 'Dr New',
        specialties: ['exotics', 'birds'],
        isManager: true,
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('edits an existing member with only name and specialties', async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const { user } = renderRoute(
      <StaffFormDialog open staff={staff} onCreate={vi.fn()} onUpdate={onUpdate} onClose={vi.fn()} />,
    );
    expect(screen.getByRole('heading', { name: 'Edit Dr Ben' })).toBeInTheDocument();
    expect(screen.queryByTestId('staff-email-input')).not.toBeInTheDocument();
    expect(screen.queryByTestId('staff-manager-switch')).not.toBeInTheDocument();
    expect(screen.getByTestId('staff-specialties-input')).toHaveValue('surgery, dentistry');
    await user.clear(screen.getByTestId('staff-name-input'));
    await user.type(screen.getByTestId('staff-name-input'), 'Dr Benjamin');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(onUpdate).toHaveBeenCalledWith({
        displayName: 'Dr Benjamin',
        specialties: ['surgery', 'dentistry'],
      }),
    );
  });

  it('shows server field errors on the field and other failures as a form error', async () => {
    const onCreate = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiError(409, 'CONFLICT', 'Taken', [{ path: 'email', message: 'Email already in use' }]),
      )
      .mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN', 'Only managers can add staff'))
      .mockRejectedValueOnce(new Error('offline'));
    const onClose = vi.fn();
    const { user } = renderRoute(
      <StaffFormDialog open onCreate={onCreate} onUpdate={vi.fn()} onClose={onClose} />,
    );
    await user.type(screen.getByTestId('staff-name-input'), 'Dr New');
    await user.type(screen.getByTestId('staff-email-input'), 'new@test.com');
    await user.type(screen.getByTestId('staff-password-input'), 'Passw0rd!');
    await user.click(screen.getByTestId('save-staff-button'));
    expect(await screen.findByText('Email already in use')).toBeInTheDocument();
    await user.click(screen.getByTestId('save-staff-button'));
    expect(await screen.findByTestId('staff-form-error')).toHaveTextContent('Only managers can add staff');
    await user.click(screen.getByTestId('save-staff-button'));
    await waitFor(() =>
      expect(screen.getByTestId('staff-form-error')).toHaveTextContent('Saving failed. Try again.'),
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});
