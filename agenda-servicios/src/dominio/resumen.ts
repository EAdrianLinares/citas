/** Estados y etiquetas de las citas en la agenda (FR-025) y resumen del día (FR-027, fase 6). */

export type Estado = 'reservada' | 'atendida' | 'no_llego' | 'cancelada';
export type Etiqueta = 'Reservada' | 'Sin marcar' | 'Atendido' | 'No llegó' | 'Cancelada';

const ETIQUETAS: Record<Exclude<Estado, 'reservada'>, Etiqueta> = {
  atendida: 'Atendido',
  no_llego: 'No llegó',
  cancelada: 'Cancelada',
};

/**
 * "Sin marcar" no es un estado: es una cita reservada cuya hora de fin ya pasó y que el
 * profesional todavía no marcó. El sistema nunca cambia estados por su cuenta.
 */
export function etiquetaCita(cita: { estado: Estado; fin: Date }, ahora: Date): Etiqueta {
  if (cita.estado === 'reservada') {
    return cita.fin.getTime() <= ahora.getTime() ? 'Sin marcar' : 'Reservada';
  }
  return ETIQUETAS[cita.estado];
}
