import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// Mock ResizeObserver globally for jsdom environment
global.ResizeObserver = class ResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
};

