import '@testing-library/jest-dom/vitest';
import './test-utils/jsdom-request';
import './api/client';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => cleanup());
