import { screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { problem } from '../../../test-utils/problems';
import { server } from '../../../test-utils/msw';
import { handleCreateStaffMember, handleUpdateStaffMember } from '../../../api/generated/msw.gen';
import type { StaffMember } from '../../../api/generated';
import { renderRoute } from '../../../test-utils/router';
import { StaffFormDialog } from '.';
import { splitSpecialties, toCreateStaffInput, toUpdateStaffInput } from './StaffFormDialog.helpers';

describe('StaffFormDialog mapping', () => {
  it('splits and trims comma-separated specialties', () => {
    expect(splitSpecialties(' surgery, dentistry ,, ')).toEqual(['surgery', 'dentistry']);
    expect(splitSpecialties('')).toEqual([]);
  });

  it('builds create and update bodies', () => {
    const v = {
      email: ' New@X.com ',
      password: 'tall-otter-sails-42',
      displayName: ' Dr New ',
      specialties: 'exotics',
      isManager: true,
    };
    expect(toCreateStaffInput(v)).toEqual({
      email: 'New@X.com',
      password: 'tall-otter-sails-42',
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
  let created: unknown[] = [];
  let updated: unknown[] = [];
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    created = [];
    updated = [];
  });
  afterEach(() => server.resetHandlers());

  it('validates required fields and password length before creating', async () => {
    server.use(
      handleCreateStaffMember(async ({ request }) => {
        created.push(await request.json());
        return HttpResponse.json({ id: 'v9', displayName: 'Dr New', specialties: [] }, { status: 201 });
      }),
    );
    const onClose = vi.fn();
    const { user } = renderRoute(<StaffFormDialog open clinicId="c1" onClose={onClose} />);
    expect(screen.getByRole('heading', { name: 'New staff member' })).toBeInTheDocument();
    await user.click(screen.getByTestId('save-staff-button'));
    expect(await screen.findAllByText('Required')).toHaveLength(3);
    await user.type(screen.getByTestId('staff-name-input'), 'Dr New');
    await user.type(screen.getByTestId('staff-email-input'), 'new@test.com');
    await user.type(screen.getByTestId('staff-password-input'), 'short');
    await user.click(screen.getByTestId('save-staff-button'));
    expect(await screen.findByText('At least 10 characters')).toBeInTheDocument();
    await user.clear(screen.getByTestId('staff-password-input'));
    await user.type(screen.getByTestId('staff-password-input'), 'aaaaaaaaaa');
    await user.click(screen.getByTestId('save-staff-button'));
    expect(await screen.findByText(/Too easy to guess/)).toBeInTheDocument();
    expect(await screen.findByTestId('staff-password-input-strength')).toHaveAttribute('data-score', '0');
    await user.clear(screen.getByTestId('staff-password-input'));
    await user.type(screen.getByTestId('staff-password-input'), 'tall-otter-sails-42');
    await user.type(screen.getByTestId('staff-specialties-input'), 'exotics, birds');
    await user.click(screen.getByTestId('staff-manager-switch'));
    await user.click(screen.getByTestId('save-staff-button'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(created).toEqual([
      {
        email: 'new@test.com',
        password: 'tall-otter-sails-42',
        displayName: 'Dr New',
        specialties: ['exotics', 'birds'],
        isManager: true,
      },
    ]);
  });

  it('edits an existing member with only name and specialties', async () => {
    server.use(
      handleUpdateStaffMember(async ({ request }) => {
        updated.push(await request.json());
        return HttpResponse.json({ ...staff, displayName: 'Dr Benjamin' });
      }),
    );
    const onClose = vi.fn();
    const { user } = renderRoute(<StaffFormDialog open clinicId="c1" staff={staff} onClose={onClose} />);
    expect(screen.getByRole('heading', { name: 'Edit Dr Ben' })).toBeInTheDocument();
    expect(screen.queryByTestId('staff-email-input')).not.toBeInTheDocument();
    expect(screen.queryByTestId('staff-manager-switch')).not.toBeInTheDocument();
    expect(screen.getByTestId('staff-specialties-input')).toHaveValue('surgery, dentistry');
    await user.clear(screen.getByTestId('staff-name-input'));
    await user.type(screen.getByTestId('staff-name-input'), 'Dr Benjamin');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(updated).toEqual([{ displayName: 'Dr Benjamin', specialties: ['surgery', 'dentistry'] }]);
  });

  it('shows server field errors on the field and other failures as a form error', async () => {
    const answers = [
      problem(409, 'Taken', [{ path: 'email', message: 'Email already in use' }]),
      problem(403, 'Only managers can add staff'),
      HttpResponse.text('offline', { status: 500 }),
    ];
    server.use(handleCreateStaffMember(() => answers.shift()));
    const onClose = vi.fn();
    const { user } = renderRoute(<StaffFormDialog open clinicId="c1" onClose={onClose} />);
    await user.type(screen.getByTestId('staff-name-input'), 'Dr New');
    await user.type(screen.getByTestId('staff-email-input'), 'new@test.com');
    await user.type(screen.getByTestId('staff-password-input'), 'tall-otter-sails-42');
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
