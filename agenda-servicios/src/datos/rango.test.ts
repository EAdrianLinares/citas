/** Lectura de rangos tstzrange tal como los devuelve PostgREST. */
import { describe, expect, it } from 'vitest';
import { rangoDesdeTexto } from './rango';

describe('rangoDesdeTexto', () => {
  it('lee el formato de Postgres con desfase corto', () => {
    const r = rangoDesdeTexto('["2026-12-11 15:00:00+00","2026-12-11 15:30:00+00")');
    expect(r.inicio.toISOString()).toBe('2026-12-11T15:00:00.000Z');
    expect(r.fin.toISOString()).toBe('2026-12-11T15:30:00.000Z');
  });

  it('respeta otros desfases y fracciones de segundo', () => {
    const r = rangoDesdeTexto('["2026-12-11 10:00:00-05","2026-12-11 10:30:00.5-05:00")');
    expect(r.inicio.toISOString()).toBe('2026-12-11T15:00:00.000Z');
    expect(r.fin.toISOString()).toBe('2026-12-11T15:30:00.500Z');
  });

  it('rechaza un texto que no es un rango', () => {
    expect(() => rangoDesdeTexto('hola')).toThrow();
  });
});
