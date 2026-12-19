/** Días de calendario en hora de Colombia, para moverse entre días de la agenda. */
import { describe, expect, it } from 'vitest';
import { fechaEnBogota, sumarDias } from './fechas';

describe('fechaEnBogota', () => {
  it('usa el día de Colombia aunque en UTC ya sea el día siguiente', () => {
    // 11:30 p. m. del 11 de diciembre en Bogotá = 04:30 UTC del 12.
    expect(fechaEnBogota(new Date('2026-12-12T04:30:00Z'))).toBe('2026-12-11');
  });
});

describe('sumarDias', () => {
  it.each([
    ['2026-12-11', 1, '2026-12-12'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2026-12-01', -1, '2026-11-30'],
    ['2028-02-28', 1, '2028-02-29'],
  ])('%s + %i → %s', (fecha, dias, esperado) => {
    expect(sumarDias(fecha, dias)).toBe(esperado);
  });
});
