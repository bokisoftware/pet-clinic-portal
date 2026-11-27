import '@testing-library/jest-dom/vitest';
import './test-utils/jsdom-request';
import './test-utils/jsdom-object-url';
import './test-utils/jsdom-resize-observer';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

configure({ asyncUtilTimeout: 5000 });

afterEach(() => cleanup());
