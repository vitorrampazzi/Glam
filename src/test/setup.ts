import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { setApiTransport } from '../lib/api';
import { fakeApi } from './fakeApi';

// Toda chamada à API vai para a API falsa em memória: os testes não usam rede nem banco.
beforeEach(() => {
  fakeApi.reset();
  setApiTransport(fakeApi.transport);
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

// jsdom não implementa rolagem; o Layout usa as duas.
window.scrollTo = (() => {}) as typeof window.scrollTo;
Element.prototype.scrollIntoView = function scrollIntoView() {};
