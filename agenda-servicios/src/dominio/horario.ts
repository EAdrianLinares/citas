/**
 * Apoyo a las pantallas de horario y bloqueos (contracts/dominio.md).
 * Los rangos de atención del día llegan como instantes desde disponibilidad_publica;
 * aquí se trabaja con horas del día 'HH:mm' tal como las edita el profesional.
 */

/** Rango del día en texto 'HH:mm', semiabierto [inicio, fin). */
export type RangoHoras = { inicio: string; fin: string };

/** '09:30' → 570. */
function aMinutos(hhmm: string): number {
  const [horas = 0, minutos = 0] = hhmm.split(':').map(Number);
  return horas * 60 + minutos;
}

/**
 * true si algún par de rangos del mismo día se cruza. Rangos que solo se tocan
 * ('09:00–12:00' y '12:00–14:00') no se cruzan, igual que la exclusión de la base de datos.
 */
export function rangosSeCruzan(rangos: RangoHoras[]): boolean {
  const ordenados = rangos
    .map((r) => ({ inicio: aMinutos(r.inicio), fin: aMinutos(r.fin) }))
    .sort((a, b) => a.inicio - b.inicio);
  let finMaximo = -Infinity;
  for (const r of ordenados) {
    if (r.inicio < finMaximo) return true;
    finMaximo = Math.max(finMaximo, r.fin);
  }
  return false;
}

/**
 * Bloqueo de día completo (FR-009): de las 00:00 a las 00:00 del día siguiente en Bogotá.
 * Colombia está en UTC−5 todo el año, sin horario de verano.
 */
export function rangoDiaCompleto(fecha: string): { inicio: Date; fin: Date } {
  const inicio = new Date(`${fecha}T00:00:00-05:00`);
  return { inicio, fin: new Date(inicio.getTime() + 24 * 60 * 60 * 1000) };
}
