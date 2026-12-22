/**
 * Agenda del día (ruta /panel, US3-1 y US3-5): citas ordenadas por hora con servicio, cliente y
 * estado; flechas para cambiar de día. El día va en la URL (?dia=YYYY-MM-DD) para volver a él
 * desde el detalle de una cita.
 */
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Cargando } from '../../componentes/Cargando';
import { MensajeError } from '../../componentes/MensajeError';
import { useNegocio } from '../../componentes/RutaProtegida';
import { fechaEnBogota, mediodiaEnBogota, sumarDias } from '../../dominio/fechas';
import { formatearFecha, formatearHora } from '../../dominio/formato';
import { etiquetaCita, resumenDelDia } from '../../dominio/resumen';
import { agendaDelDia, type CitaAgenda } from '../../datos/panel';
import { cerrarSesion } from '../../datos/sesion';
import type { CodigoObtenido } from '../../datos/errores';
import { EtiquetaEstado } from './EtiquetaEstado';
import { TarjetaResumen } from './TarjetaResumen';
import { MenuPanel } from './EncabezadoPanel';

type Carga = { tipo: 'cargando' } | { tipo: 'error'; codigo: CodigoObtenido } | { tipo: 'listo'; citas: CitaAgenda[] };

const FECHA_VALIDA = /^\d{4}-\d{2}-\d{2}$/;

export default function PaginaAgenda() {
  const negocio = useNegocio();
  const [parametros, setParametros] = useSearchParams();
  const hoy = fechaEnBogota(new Date());
  const diaUrl = parametros.get('dia');
  const dia = diaUrl && FECHA_VALIDA.test(diaUrl) ? diaUrl : hoy;
  const [carga, setCarga] = useState<Carga>({ tipo: 'cargando' });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    setCarga({ tipo: 'cargando' });
    agendaDelDia(dia).then((r) => {
      if (vigente) setCarga(r.ok ? { tipo: 'listo', citas: r.datos } : { tipo: 'error', codigo: r.codigo });
    });
    return () => {
      vigente = false;
    };
  }, [dia, intento]);

  const irA = (nuevo: string) => setParametros(nuevo === hoy ? {} : { dia: nuevo }, { replace: true });
  const titulo = dia === hoy ? 'Hoy' : dia === sumarDias(hoy, 1) ? 'Mañana' : dia === sumarDias(hoy, -1) ? 'Ayer' : null;
  const ahora = new Date();

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-600">Agenda de</p>
          <h1 className="truncate text-xl font-bold text-marca-oscuro">{negocio.nombre}</h1>
        </div>
        <button
          type="button"
          onClick={() => cerrarSesion()}
          className="min-h-12 shrink-0 px-2 font-semibold text-slate-600 underline underline-offset-4"
        >
          Salir
        </button>
      </header>

      <MenuPanel />

      <nav aria-label="Cambiar de día" className="flex items-center justify-between gap-2 rounded-xl bg-slate-100 p-2">
        <button
          type="button"
          onClick={() => irA(sumarDias(dia, -1))}
          aria-label="Día anterior"
          className="min-h-12 min-w-12 rounded-lg bg-white text-xl font-bold text-marca-oscuro"
        >
          ‹
        </button>
        <div className="text-center">
          {titulo && <p className="font-bold text-marca-oscuro">{titulo}</p>}
          <p className={titulo ? 'text-sm text-slate-600 first-letter:uppercase' : 'font-bold text-marca-oscuro first-letter:uppercase'}>
            {formatearFecha(mediodiaEnBogota(dia))}
          </p>
        </div>
        <button
          type="button"
          onClick={() => irA(sumarDias(dia, 1))}
          aria-label="Día siguiente"
          className="min-h-12 min-w-12 rounded-lg bg-white text-xl font-bold text-marca-oscuro"
        >
          ›
        </button>
      </nav>
      {dia !== hoy && (
        <button type="button" onClick={() => irA(hoy)} className="-mt-2 min-h-12 font-semibold text-marca-azul underline underline-offset-4">
          Volver a hoy
        </button>
      )}

      {carga.tipo === 'cargando' && <Cargando texto="Cargando citas…" />}
      {carga.tipo === 'error' && <MensajeError codigo={carga.codigo} onReintentar={() => setIntento((i) => i + 1)} />}
      {carga.tipo === 'listo' && <TarjetaResumen resumen={resumenDelDia(carga.citas, ahora)} />}
      {carga.tipo === 'listo' && carga.citas.length === 0 && (
        <p className="rounded-xl bg-slate-100 p-4 text-slate-700">No tienes citas este día.</p>
      )}
      {carga.tipo === 'listo' && carga.citas.length > 0 && (
        <ul className="flex flex-col gap-2">
          {carga.citas.map((c) => {
            const etiqueta = etiquetaCita(c, ahora);
            return (
              <li key={c.id}>
                <Link
                  to={`/panel/cita/${c.id}`}
                  state={{ dia }}
                  className={`flex min-h-12 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3
                    focus:outline-none focus-visible:ring-4 focus-visible:ring-marca-cian/60
                    ${etiqueta === 'Cancelada' ? 'opacity-60' : ''}`}
                >
                  <span className="w-20 shrink-0 font-bold text-marca-oscuro">{formatearHora(c.inicio)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-marca-oscuro">
                      {c.cliente ?? <em className="font-normal text-slate-500">Cliente eliminado</em>}
                    </span>
                    <span className="block truncate text-sm text-slate-600">{c.servicio}</span>
                  </span>
                  <EtiquetaEstado etiqueta={etiqueta} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
