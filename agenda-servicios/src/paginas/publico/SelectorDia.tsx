/**
 * Días para reservar: hoy y los 5 siguientes, en hora de Colombia (FR-015, FR-016). Van en una
 * cuadrícula de 3 columnas: se ven todos sin deslizar en una pantalla de 360 px.
 */
import { useMemo } from 'react';
import { format } from 'date-fns';
import { tz } from '@date-fns/tz';
import { formatearFechaCorta, ZONA_COLOMBIA } from '../../dominio/formato';

export const DIAS_ADELANTE = 5;
const DIA_MS = 24 * 60 * 60 * 1000;

/** 'YYYY-MM-DD' → mediodía de ese día en Bogotá, para mostrarlo sin saltos de día. */
export function mediodia(fecha: string): Date {
  return new Date(`${fecha}T12:00:00-05:00`);
}

/** Lista de fechas 'YYYY-MM-DD' desde hoy (Colombia) hasta hoy + DIAS_ADELANTE. */
export function diasReservables(ahora = new Date()): string[] {
  const hoy = format(ahora, 'yyyy-MM-dd', { in: tz(ZONA_COLOMBIA) });
  const base = mediodia(hoy).getTime();
  return Array.from({ length: DIAS_ADELANTE + 1 }, (_, i) =>
    new Date(base + i * DIA_MS - 5 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
}

interface Props {
  seleccionado: string;
  onElegir: (fecha: string) => void;
}

export function SelectorDia({ seleccionado, onElegir }: Props) {
  const dias = useMemo(() => diasReservables(), []);
  const hoy = dias[0];
  const manana = dias[1];

  return (
    <fieldset>
      <legend className="mb-2 font-semibold text-marca-oscuro">Elige el día</legend>
      <div className="grid grid-cols-3 gap-2" role="radiogroup">
        {dias.map((fecha) => {
          const activo = fecha === seleccionado;
          const etiqueta = fecha === hoy ? 'Hoy' : fecha === manana ? 'Mañana' : formatearFechaCorta(mediodia(fecha));
          return (
            <button
              key={fecha}
              type="button"
              role="radio"
              aria-checked={activo}
              onClick={() => onElegir(fecha)}
              className={`min-h-12 rounded-xl border px-2 py-2 text-sm font-medium whitespace-nowrap
                focus:outline-none focus-visible:ring-4 focus-visible:ring-marca-cian/60
                ${activo ? 'border-marca-azul bg-marca-azul text-white' : 'border-slate-300 bg-white text-marca-oscuro'}`}
            >
              {etiqueta}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
