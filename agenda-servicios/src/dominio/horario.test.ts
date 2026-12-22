/** T023: rangos de atención de un mismo día que se cruzan (FR-008, pantalla de horario). */
import { describe, expect, it } from 'vitest';
import { rangoDiaCompleto, rangosSeCruzan } from './horario';

describe('rangosSeCruzan', () => {
  it('detecta rangos cruzados', () => {
    expect(
      rangosSeCruzan([
        { inicio: '09:00', fin: '12:00' },
        { inicio: '11:00', fin: '13:00' },
      ]),
    ).toBe(true);
  });

  it('acepta rangos que solo se tocan', () => {
    expect(
      rangosSeCruzan([
        { inicio: '09:00', fin: '12:00' },
        { inicio: '12:00', fin: '14:00' },
      ]),
    ).toBe(false);
  });

  it('acepta mañana y tarde separadas', () => {
    expect(
      rangosSeCruzan([
        { inicio: '09:00', fin: '12:00' },
        { inicio: '14:00', fin: '19:00' },
      ]),
    ).toBe(false);
  });

  it('detecta el cruce aunque los rangos lleguen desordenados', () => {
    expect(
      rangosSeCruzan([
        { inicio: '14:00', fin: '19:00' },
        { inicio: '09:00', fin: '12:00' },
        { inicio: '18:30', fin: '20:00' },
      ]),
    ).toBe(true);
  });

  it('detecta un rango contenido dentro de otro', () => {
    expect(
      rangosSeCruzan([
        { inicio: '09:00', fin: '19:00' },
        { inicio: '10:00', fin: '11:00' },
      ]),
    ).toBe(true);
  });

  it('detecta dos rangos iguales', () => {
    expect(
      rangosSeCruzan([
        { inicio: '09:00', fin: '12:00' },
        { inicio: '09:00', fin: '12:00' },
      ]),
    ).toBe(true);
  });

  it('una lista vacía no tiene cruces', () => {
    expect(rangosSeCruzan([])).toBe(false);
  });

  it('un solo rango no tiene cruces', () => {
    expect(rangosSeCruzan([{ inicio: '09:00', fin: '12:00' }])).toBe(false);
  });
});

/** T070: bloqueo de día completo (FR-009, data-model.md: bloqueos.rango). */
describe('rangoDiaCompleto', () => {
  it('va de las 00:00 a las 00:00 del día siguiente en Bogotá', () => {
    const r = rangoDiaCompleto('2026-12-12');
    expect(r.inicio.toISOString()).toBe('2026-12-12T05:00:00.000Z');
    expect(r.fin.toISOString()).toBe('2026-12-13T05:00:00.000Z');
  });

  it('cruza fin de mes y de año', () => {
    const r = rangoDiaCompleto('2026-12-31');
    expect(r.inicio.toISOString()).toBe('2026-12-31T05:00:00.000Z');
    expect(r.fin.toISOString()).toBe('2027-01-01T05:00:00.000Z');
  });

  it('no depende de la zona del equipo (las pruebas corren en Europe/Madrid)', () => {
    const r = rangoDiaCompleto('2026-03-29'); // cambio de hora en Europa
    expect(r.fin.getTime() - r.inicio.getTime()).toBe(24 * 60 * 60 * 1000);
  });
});
