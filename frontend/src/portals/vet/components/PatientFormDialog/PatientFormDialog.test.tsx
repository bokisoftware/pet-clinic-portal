import { cleanup, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddClientBody, Client, CreatePatientBody } from '../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../auth/store';
import { vetUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { patient } from '../../../../test-utils/vet-fixtures';
import { PatientFormDialog } from './PatientFormDialog';
import {
  handleAddClient,
  handleCreatePatient,
  handleListClients,
} from '../../../../api/generated/portal/msw.gen';

const mia: Client = {
  id: '11111111-1111-4111-8111-111111111111',
  displayName: 'Mia Owner',
  email: 'mia@test.com',
  phone: '+381 60 123 4567',
  portalActive: true,
  petCount: 2,
};
const linda: Client = {
  id: '12121212-1212-4121-8121-121212121212',
  displayName: 'Linda Parker',
  email: 'linda@test.com',
  phone: '+49 30 1234',
  portalActive: false,
  petCount: 0,
};

function conflict(path: string, message: string) {
  return HttpResponse.json(
    { error: { code: 'CONFLICT', message: 'Conflict', details: [{ path, message }] } },
    { status: 409 },
  );
}

describe('PatientFormDialog', { timeout: 20_000 }, () => {
  let clientPosts: AddClientBody[];
  let patientPosts: CreatePatientBody[];
  let patientResponse: () => Response;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    setSession('tok', vetUser);
    clientPosts = [];
    patientPosts = [];
    patientResponse = () =>
      HttpResponse.json(patient('d0000000-0000-4000-8000-000000000009', { name: 'Bo' }), { status: 201 });
    server.use(
      handleListClients(() => HttpResponse.json([linda, mia])),
      handleAddClient(async ({ request }) => {
        const body = (await request.json()) as AddClientBody;
        clientPosts.push(body);
        if (body.email === mia.email) return conflict('email', 'Already registered at this clinic');
        return HttpResponse.json({ ...linda, ...body, id: linda.id }, { status: 201 });
      }),
      handleCreatePatient(async ({ request }) => {
        patientPosts.push((await request.json()) as CreatePatientBody);
        return patientResponse();
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });

  function renderDialog() {
    const onCreated = vi.fn();
    const view = renderRoute(<PatientFormDialog open onClose={vi.fn()} onCreated={onCreated} />);
    return { ...view, onCreated };
  }

  it('adds a patient for an existing client found by phone', async () => {
    const { user, onCreated } = renderDialog();
    await user.type(screen.getByTestId('client-input'), '4567');
    const options = await screen.findAllByTestId('client-option');
    expect(options.map((o) => o.textContent)).toEqual([`Mia Owner${mia.phone} · ${mia.email}`]);
    await user.click(options[0]!);
    await user.type(screen.getByTestId('pet-name-input'), 'Bo');
    await user.selectOptions(screen.getByTestId('pet-species-select'), 'cat');
    await user.click(screen.getByTestId('save-patient-button'));
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(clientPosts).toEqual([]);
    expect(patientPosts[0]).toMatchObject({ ownerId: mia.id, name: 'Bo', species: 'cat', breed: null });
  });

  it('needs a client and a pet name', async () => {
    const { user } = renderDialog();
    await user.click(screen.getByTestId('save-patient-button'));
    expect(await screen.findByText('Choose a client or add a new one')).toBeInTheDocument();
    expect(screen.getByText('Name is required')).toBeInTheDocument();
    expect(patientPosts).toEqual([]);
  });

  it('adds a new client from what was typed, then the patient', async () => {
    const { user, onCreated } = renderDialog();
    await user.type(screen.getByTestId('client-input'), 'Brian Hill');
    const create = await screen.findByTestId('new-client-option');
    expect(create).toHaveTextContent('Add "Brian Hill" as a new client');
    await user.click(create);
    expect(screen.getByTestId('client-name-input')).toHaveValue('Brian Hill');
    await user.click(screen.getByTestId('save-patient-button'));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    await user.type(screen.getByTestId('client-email-input'), 'brian@test.com');
    await user.type(screen.getByTestId('client-phone-input'), '+385 1 234');
    await user.type(screen.getByTestId('pet-name-input'), 'Bo');
    await user.click(screen.getByTestId('save-patient-button'));
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(clientPosts).toEqual([
      { displayName: 'Brian Hill', email: 'brian@test.com', phone: '+385 1 234' },
    ]);
    expect(patientPosts[0]?.ownerId).toBe(linda.id);
  });

  it('shows a taken email on the email field and adds nothing', async () => {
    const { user } = renderDialog();
    await user.click(screen.getByTestId('client-input'));
    await user.click(await screen.findByTestId('new-client-option'));
    await user.type(screen.getByTestId('client-name-input'), 'Mia Again');
    await user.type(screen.getByTestId('client-email-input'), mia.email);
    await user.type(screen.getByTestId('client-phone-input'), '+381 1');
    await user.type(screen.getByTestId('pet-name-input'), 'Bo');
    await user.click(screen.getByTestId('save-patient-button'));
    expect(await screen.findByText('Already registered at this clinic')).toBeInTheDocument();
    expect(patientPosts).toEqual([]);
  });

  it('keeps a client it already added when the patient fails, so a retry does not add them twice', async () => {
    patientResponse = () => conflict('microchip', 'Already registered at this clinic');
    const { user, onCreated } = renderDialog();
    await user.type(screen.getByTestId('client-input'), 'Brian');
    await user.click(await screen.findByTestId('new-client-option'));
    await user.type(screen.getByTestId('client-email-input'), 'brian@test.com');
    await user.type(screen.getByTestId('client-phone-input'), '+385 1 234');
    await user.type(screen.getByTestId('pet-name-input'), 'Bo');
    await user.type(screen.getByTestId('pet-microchip-input'), '941');
    await user.click(screen.getByTestId('save-patient-button'));
    expect(await screen.findByText('Already registered at this clinic')).toBeInTheDocument();
    expect(screen.queryByTestId('client-email-input')).not.toBeInTheDocument();
    patientResponse = () =>
      HttpResponse.json({ error: { code: 'X', message: 'Server unavailable' } }, { status: 503 });
    await user.click(screen.getByTestId('save-patient-button'));
    expect(await screen.findByTestId('patient-form-error')).toHaveTextContent('Server unavailable');
    expect(clientPosts).toHaveLength(1);
    expect(patientPosts.map((p) => p.ownerId)).toEqual([linda.id, linda.id]);
    expect(onCreated).not.toHaveBeenCalled();
  });
});
