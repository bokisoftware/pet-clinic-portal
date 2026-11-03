import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../../auth/store';
import { managerUser, vetUser } from '../../../test-utils/fixtures';
import { LocationProbe, renderRoute } from '../../../test-utils/router';
import { ManagerGate } from './ManagerGate';

function renderGate() {
  return renderRoute(null, {
    route: '/clinic/campaigns',
    routes: [
      {
        element: <ManagerGate />,
        children: [{ path: '/clinic/campaigns', element: <p>Campaigns</p> }],
      },
      { path: '*', element: <LocationProbe /> },
    ],
  });
}

describe('ManagerGate', () => {
  afterEach(() => {
    cleanup();
    clearSession();
  });

  it('lets a clinic manager in', () => {
    setSession('tok', managerUser);
    renderGate();
    expect(screen.getByText('Campaigns')).toBeInTheDocument();
  });

  it('sends any other vet to their home page', () => {
    setSession('tok', vetUser);
    renderGate();
    expect(screen.getByTestId('location')).toHaveTextContent('/clinic/today');
  });

  it('renders nothing before the session is known', () => {
    clearSession();
    const { container } = renderGate();
    expect(container).toBeEmptyDOMElement();
  });
});
