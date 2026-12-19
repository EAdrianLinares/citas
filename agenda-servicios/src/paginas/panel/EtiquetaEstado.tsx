/** Etiqueta de color para el estado de una cita (FR-025). */
import type { Etiqueta } from '../../dominio/resumen';

const COLORES: Record<Etiqueta, string> = {
  Reservada: 'bg-blue-100 text-blue-800',
  'Sin marcar': 'bg-amber-100 text-amber-900',
  Atendido: 'bg-emerald-100 text-emerald-800',
  'No llegó': 'bg-red-100 text-red-800',
  Cancelada: 'bg-slate-200 text-slate-700',
};

export function EtiquetaEstado({ etiqueta }: { etiqueta: Etiqueta }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap ${COLORES[etiqueta]}`}>
      {etiqueta}
    </span>
  );
}
