/** Días de calendario 'YYYY-MM-DD' en hora de Colombia (FR-016). */
import { format } from 'date-fns';
import { tz } from '@date-fns/tz';
import { ZONA_COLOMBIA } from './formato';

export function fechaEnBogota(instante: Date): string {
  return format(instante, 'yyyy-MM-dd', { in: tz(ZONA_COLOMBIA) });
}

/** Suma días de calendario (sin depender de la zona del equipo). */
export function sumarDias(fecha: string, dias: number): string {
  const mediodiaUtc = new Date(`${fecha}T12:00:00Z`).getTime();
  return new Date(mediodiaUtc + dias * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Mediodía de ese día en Bogotá, para mostrar la fecha sin saltos de día. */
export function mediodiaEnBogota(fecha: string): Date {
  return new Date(`${fecha}T12:00:00-05:00`);
}
