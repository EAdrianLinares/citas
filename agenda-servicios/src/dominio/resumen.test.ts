/** T043: etiqueta de cada cita en la agenda (FR-025). "Sin marcar" es solo una etiqueta. */
import { describe, expect, it } from 'vitest';
import { etiquetaCita } from './resumen';

const ahora = new Date('2026-12-11T10:00:00-05:00');
const antes = new Date('2026-12-11T09:30:00-05:00');
const despues = new Date('2026-12-11T10:30:00-05:00');

describe('etiquetaCita', () => {
  it('una cita reservada que no ha terminado es "Reservada"', () => {
    expect(etiquetaCita({ estado: 'reservada', fin: despues }, ahora)).toBe('Reservada');
  });

  it('una cita reservada cuya hora de fin ya pasó es "Sin marcar"', () => {
    expect(etiquetaCita({ estado: 'reservada', fin: antes }, ahora)).toBe('Sin marcar');
  });

  it('una cita que termina justo ahora ya es "Sin marcar"', () => {
    expect(etiquetaCita({ estado: 'reservada', fin: ahora }, ahora)).toBe('Sin marcar');
  });

  it.each([
    ['atendida', 'Atendido'],
    ['no_llego', 'No llegó'],
    ['cancelada', 'Cancelada'],
  ] as const)('%s → %s, haya pasado o no la hora', (estado, etiqueta) => {
    expect(etiquetaCita({ estado, fin: antes }, ahora)).toBe(etiqueta);
    expect(etiquetaCita({ estado, fin: despues }, ahora)).toBe(etiqueta);
  });
});
