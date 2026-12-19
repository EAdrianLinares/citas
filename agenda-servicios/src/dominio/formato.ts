/**
 * Formatos de Colombia (Principio IV, FR-007). Todas las horas se muestran en America/Bogota,
 * sin importar la zona horaria del dispositivo.
 */
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { tz } from '@date-fns/tz';

export const ZONA_COLOMBIA = 'America/Bogota';
const enBogota = tz(ZONA_COLOMBIA);

/** 30000 → '$30.000'. Pesos enteros, sin decimales, con punto como separador de miles. */
export function formatearPesos(valor: number): string {
  const entero = Math.round(valor);
  const signo = entero < 0 ? '-' : '';
  const miles = Math.abs(entero)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${signo}$${miles}`;
}

/** '3:00 p. m.' en hora de Colombia. */
export function formatearHora(instante: Date): string {
  const hora = format(instante, 'h:mm', { in: enBogota });
  const meridiano = format(instante, 'H', { in: enBogota });
  return `${hora} ${Number(meridiano) < 12 ? 'a. m.' : 'p. m.'}`;
}

/** 'viernes 11 de diciembre' en hora de Colombia. */
export function formatearFecha(instante: Date): string {
  return format(instante, "EEEE d 'de' MMMM", { in: enBogota, locale: es });
}

/** 'vie 11 dic' para selectores de día. */
export function formatearFechaCorta(instante: Date): string {
  const sinPunto = (texto: string) => texto.replace('.', '').slice(0, 3);
  const dia = sinPunto(format(instante, 'EEE', { in: enBogota, locale: es }));
  const mes = sinPunto(format(instante, 'MMM', { in: enBogota, locale: es }));
  return `${dia} ${format(instante, 'd', { in: enBogota })} ${mes}`;
}

/** 'a las 3:00 p. m.', o 'a la 1:00 p. m.' para la una, en hora de Colombia. */
export function aLaHora(instante: Date): string {
  const hora = formatearHora(instante);
  return `${hora.startsWith('1:') ? 'a la' : 'a las'} ${hora}`;
}
