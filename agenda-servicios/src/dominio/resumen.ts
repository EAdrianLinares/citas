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

export interface ResumenDia {
  citas: number;
  atendidas: number;
  noLlego: number;
  sinMarcar: number;
  totalCop: number;
}

/**
 * Resumen del día (FR-027): las canceladas no cuentan; el total suma el precio guardado de las
 * atendidas; "Sin marcar" = reservadas cuya hora de fin ya pasó (no suman al total).
 */
export function resumenDelDia(citas: { estado: Estado; precioCop: number; fin: Date }[], ahora: Date): ResumenDia {
  const resumen: ResumenDia = { citas: 0, atendidas: 0, noLlego: 0, sinMarcar: 0, totalCop: 0 };
  for (const cita of citas) {
    if (cita.estado === 'cancelada') continue;
    resumen.citas++;
    if (cita.estado === 'atendida') {
      resumen.atendidas++;
      resumen.totalCop += cita.precioCop;
    } else if (cita.estado === 'no_llego') {
      resumen.noLlego++;
    } else if (etiquetaCita(cita, ahora) === 'Sin marcar') {
      resumen.sinMarcar++;
    }
  }
  return resumen;
}
