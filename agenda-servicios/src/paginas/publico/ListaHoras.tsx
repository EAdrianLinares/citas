/**
 * Horas libres de un día. Pide los insumos a disponibilidad_publica y calcula con
 * calcularHorasDisponibles usando la hora del servidor (caso 6), no la del celular.
 */
import { useEffect, useState } from 'react';
import { Cargando } from '../../componentes/Cargando';
import { MensajeError } from '../../componentes/MensajeError';
import { calcularHorasDisponibles } from '../../dominio/disponibilidad';
import { formatearHora } from '../../dominio/formato';
import { obtenerDisponibilidad } from '../../datos/publico';
import type { CodigoObtenido } from '../../datos/errores';

interface Props {
  enlace: string;
  fecha: string;
  duracionMin: number;
  /** Cambia para volver a pedir las horas (p. ej. tras HORA_NO_DISPONIBLE). */
  recarga: number;
  onElegir: (inicio: Date) => void;
}

type Estado =
  | { tipo: 'cargando' }
  | { tipo: 'error'; codigo: CodigoObtenido }
  | { tipo: 'listo'; horas: Date[] };

export function ListaHoras({ enlace, fecha, duracionMin, recarga, onElegir }: Props) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    setEstado({ tipo: 'cargando' });
    obtenerDisponibilidad(enlace, fecha).then((r) => {
      if (!vigente) return;
      if (!r.ok) {
        setEstado({ tipo: 'error', codigo: r.codigo });
        return;
      }
      const horas = calcularHorasDisponibles({
        rangosAtencion: r.datos.rangosAtencion,
        duracionMin,
        ocupados: r.datos.ocupados,
        bloqueos: r.datos.bloqueos,
        ahora: r.datos.ahora,
      });
      setEstado({ tipo: 'listo', horas });
    });
    return () => {
      vigente = false;
    };
  }, [enlace, fecha, duracionMin, recarga, intento]);

  if (estado.tipo === 'cargando') return <Cargando texto="Buscando horas libres…" />;
  if (estado.tipo === 'error') {
    return <MensajeError codigo={estado.codigo} onReintentar={() => setIntento((i) => i + 1)} />;
  }
  if (estado.horas.length === 0) {
    return (
      <p className="rounded-xl bg-slate-100 p-4 text-slate-700">
        No hay horas disponibles este día. Prueba con otro día.
      </p>
    );
  }

  return (
    <fieldset>
      <legend className="mb-2 font-semibold text-marca-oscuro">Elige la hora</legend>
      <div className="grid grid-cols-3 gap-2">
        {estado.horas.map((hora) => (
          <button
            key={hora.getTime()}
            type="button"
            onClick={() => onElegir(hora)}
            className="min-h-12 rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium text-marca-oscuro
              hover:border-marca-azul focus:outline-none focus-visible:ring-4 focus-visible:ring-marca-cian/60"
          >
            {formatearHora(hora)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
