import '@testing-library/jest-dom/vitest';
import './test-utils/jsdom-request';
import './test-utils/jsdom-object-url';
import './test-utils/jsdom-resize-observer';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

configure({ asyncUtilTimeout: 5000 });

afterEach(() => cleanup());

vi.mock('./components/ui/DataTable/DataTable.constants', async (original) => ({
  ...(await original<typeof import('./components/ui/DataTable/DataTable.constants')>()),
  SEARCH_FROM: 0,
}));
