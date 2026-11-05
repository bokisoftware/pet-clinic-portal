import { cleanup, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { useState } from 'react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Medication } from '../../../../api/generated';
import { clearSession, setSession } from '../../../../auth/store';
import { vetUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { MedicationField } from './MedicationField';
import { handleSearchMedications } from '../../../../api/generated/msw.gen';

const metacam: Medication = {
  id: 'A1',
  name: 'Metacam 1.5 mg/ml Oral Suspension for Dogs',
  holder: 'Boehringer',
  activeSubstances: ['Meloxicam'],
  targetSpecies: ['Dogs'],
  category: 'POM-V',
  form: 'Oral suspension',
  therapeuticGroup: 'NSAID',
  controlled: false,
  spcUrl: null,
};

function Harness() {
  const [value, setValue] = useState('');
  return (
    <>
      <MedicationField
        value={value}
        onChange={setValue}
        label="Medication"
        testId="med-input"
        species="dog"
      />
      <output data-testid="value">{value}</output>
    </>
  );
}

describe('MedicationField', () => {
  let queries: URLSearchParams[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    setSession('tok', vetUser);
    queries = [];
    server.use(
      handleSearchMedications(({ request }) => {
        queries.push(new URL(request.url).searchParams);
        return HttpResponse.json([metacam]);
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });

  it('suggests products for the pet species and keeps free text', async () => {
    const { user } = renderRoute(<Harness />);
    await user.type(screen.getByTestId('med-input'), 'meta');
    const option = await screen.findByTestId('medication-option');
    expect(option).toHaveTextContent('Meloxicam · Oral suspension · POM-V');
    expect(queries.at(-1)?.get('q')).toBe('meta');
    expect(queries.at(-1)?.get('species')).toBe('dog');
    await user.click(option);
    expect(screen.getByTestId('value')).toHaveTextContent(metacam.name);
    await user.clear(screen.getByTestId('med-input'));
    await user.type(screen.getByTestId('med-input'), 'Home remedy');
    await waitFor(() => expect(screen.getByTestId('value')).toHaveTextContent('Home remedy'));
  });
});
