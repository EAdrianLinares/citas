/** T010: formato de pesos, horas y fechas de Colombia (Principio IV, FR-007). */
import { describe, expect, it } from 'vitest';
import { formatearFecha, formatearFechaCorta, formatearHora, formatearPesos } from './formato';

describe('formatearPesos', () => {
  it.each([
    [30000, '$30.000'],
    [0, '$0'],
    [500, '$500'],
    [1500000, '$1.500.000'],
    [123456789, '$123.456.789'],
  ])('%i → %s', (valor, esperado) => {
    expect(formatearPesos(valor)).toBe(esperado);
  });

  it('no muestra decimales aunque llegue un número con decimales', () => {
    expect(formatearPesos(29999.6)).toBe('$30.000');
  });
});

describe('formatearHora (hora de Colombia)', () => {
  it('muestra la hora local de Bogotá aunque el equipo esté en otra zona', () => {
    // 20:00 UTC = 3:00 p. m. en Bogotá (UTC−5). Las pruebas corren con TZ=Europe/Madrid.
    expect(formatearHora(new Date('2026-12-11T20:00:00Z'))).toBe('3:00 p. m.');
  });

  it('usa a. m. en la mañana y no pone cero adelante', () => {
    expect(formatearHora(new Date('2026-12-11T09:30:00-05:00'))).toBe('9:30 a. m.');
  });

  it('mediodía y medianoche', () => {
    expect(formatearHora(new Date('2026-12-11T12:00:00-05:00'))).toBe('12:00 p. m.');
    expect(formatearHora(new Date('2026-12-11T00:00:00-05:00'))).toBe('12:00 a. m.');
  });
});

describe('formatearFecha (hora de Colombia)', () => {
  it('día de la semana, número y mes en español', () => {
    expect(formatearFecha(new Date('2026-12-11T15:00:00-05:00'))).toBe('viernes 11 de diciembre');
  });

  it('usa la fecha de Bogotá, no la del equipo', () => {
    // 11 de diciembre 11:30 p. m. en Bogotá ya es 12 de diciembre en UTC y en Madrid.
    expect(formatearFecha(new Date('2026-12-12T04:30:00Z'))).toBe('viernes 11 de diciembre');
  });

  it('fecha corta para selectores de día', () => {
    expect(formatearFechaCorta(new Date('2026-12-11T15:00:00-05:00'))).toBe('vie 11 dic');
  });
});
