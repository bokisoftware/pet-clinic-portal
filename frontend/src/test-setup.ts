import '@testing-library/jest-dom/vitest';
import './testing/jsdom-request';
import './testing/jsdom-object-url';
import './testing/jsdom-resize-observer';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import type * as TableConstants from './components/ui/DataTable/DataTable.constants';

configure({ asyncUtilTimeout: 5000 });

afterEach(() => cleanup());

vi.mock('./components/ui/DataTable/DataTable.constants', async (original) => ({
  ...(await original<typeof TableConstants>()),
  SEARCH_FROM: 0,
}));
