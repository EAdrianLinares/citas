/** Identificador de cada intento de reserva (research.md R9), también en páginas http:// de la red local. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nuevoUuid } from './uuid';

const FORMATO_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

afterEach(() => vi.unstubAllGlobals());

describe('nuevoUuid', () => {
  it('genera un UUID v4 válido y distinto cada vez', () => {
    const a = nuevoUuid();
    const b = nuevoUuid();
    expect(a).toMatch(FORMATO_V4);
    expect(b).toMatch(FORMATO_V4);
    expect(a).not.toBe(b);
  });

  it('funciona aunque el navegador no tenga crypto.randomUUID (http:// fuera de localhost)', () => {
    const { getRandomValues } = globalThis.crypto;
    vi.stubGlobal('crypto', { getRandomValues: getRandomValues.bind(globalThis.crypto) });
    expect(nuevoUuid()).toMatch(FORMATO_V4);
  });
});
