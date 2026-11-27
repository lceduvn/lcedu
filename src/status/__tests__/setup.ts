// src/status/__tests__/setup.ts
import { vi } from 'vitest';
// Mock fetch globally for storageService tests
global.fetch = vi.fn();
