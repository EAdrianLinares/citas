/** T043: etiqueta de cada cita en la agenda (FR-025). "Sin marcar" es solo una etiqueta. */
import { describe, expect, it } from 'vitest';
import { etiquetaCita, resumenDelDia, type Estado } from './resumen';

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

/** T054: resumen del día (US6-1 a US6-3, FR-027). */
describe('resumenDelDia', () => {
  const seisPm = new Date('2026-12-11T18:00:00-05:00');
  const fin = (hhmm: string) => new Date(`2026-12-11T${hhmm}:00-05:00`);
  const cita = (estado: Estado, finHora: string, precioCop = 30000) => ({ estado, precioCop, fin: fin(finHora) });

  it('US6-1: 5 citas, 3 atendidas de $30.000, 1 no llegó y 1 reservada futura → total $90.000', () => {
    const citas = [
      cita('atendida', '09:30'),
      cita('atendida', '10:30'),
      cita('atendida', '11:30'),
      cita('no_llego', '14:30'),
      cita('reservada', '18:30'),
    ];
    expect(resumenDelDia(citas, seisPm)).toEqual({ citas: 5, atendidas: 3, noLlego: 1, sinMarcar: 0, totalCop: 90000 });
  });

  it('US6-1: si la reservada ya terminó, aparece 1 "Sin marcar"', () => {
    const citas = [cita('atendida', '09:30'), cita('reservada', '15:30')];
    expect(resumenDelDia(citas, seisPm)).toMatchObject({ citas: 2, sinMarcar: 1 });
  });

  it('US6-2: una cancelada no cuenta en las citas ni en el total', () => {
    const citas = [cita('atendida', '09:30'), cita('cancelada', '10:30')];
    expect(resumenDelDia(citas, seisPm)).toEqual({ citas: 1, atendidas: 1, noLlego: 0, sinMarcar: 0, totalCop: 30000 });
  });

  it('US6-3: a las 6:00 p. m. una cita de las 3:00 p. m. reservada es "Sin marcar" y no suma', () => {
    const citas = [cita('reservada', '15:30', 45000)];
    expect(resumenDelDia(citas, seisPm)).toEqual({ citas: 1, atendidas: 0, noLlego: 0, sinMarcar: 1, totalCop: 0 });
  });

  it('el total usa el precio guardado en cada cita', () => {
    const citas = [cita('atendida', '09:30', 30000), cita('atendida', '10:30', 45000)];
    expect(resumenDelDia(citas, seisPm).totalCop).toBe(75000);
  });

  it('un día sin citas da todo en cero', () => {
    expect(resumenDelDia([], seisPm)).toEqual({ citas: 0, atendidas: 0, noLlego: 0, sinMarcar: 0, totalCop: 0 });
  });
});
