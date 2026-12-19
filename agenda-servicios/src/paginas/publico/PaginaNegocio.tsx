/**
 * Página pública del negocio (`/:enlace`, US1): servicio → día → hora → datos → confirmación.
 * No pide cuenta. Pie "Hecho con Negocio al Clic".
 */
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { Cargando } from '../../componentes/Cargando';
import { MensajeError } from '../../componentes/MensajeError';
import { formatearPesos } from '../../dominio/formato';
import { mensajeDeError } from '../../dominio/errores';
import { obtenerNegocio, type NegocioPublico, type ReservaCreada, type ServicioPublico } from '../../datos/publico';
import type { CodigoObtenido } from '../../datos/errores';
import { ConfirmacionReserva } from './ConfirmacionReserva';
import { FormularioReserva } from './FormularioReserva';
import { ListaHoras } from './ListaHoras';
import { diasReservables, SelectorDia } from './SelectorDia';

type Carga = { tipo: 'cargando' } | { tipo: 'error'; codigo: CodigoObtenido } | { tipo: 'listo'; negocio: NegocioPublico };

export default function PaginaNegocio() {
  const { enlace = '' } = useParams();
  const [carga, setCarga] = useState<Carga>({ tipo: 'cargando' });
  const [intento, setIntento] = useState(0);

  const [servicio, setServicio] = useState<ServicioPublico | null>(null);
  const [fecha, setFecha] = useState(() => diasReservables()[0]!);
  const [hora, setHora] = useState<Date | null>(null);
  const [reserva, setReserva] = useState<ReservaCreada | null>(null);
  const [recargaHoras, setRecargaHoras] = useState(0);
  const [avisoHoraTomada, setAvisoHoraTomada] = useState(false);

  useEffect(() => {
    let vigente = true;
    setCarga({ tipo: 'cargando' });
    obtenerNegocio(enlace).then((r) => {
      if (!vigente) return;
      setCarga(r.ok ? { tipo: 'listo', negocio: r.datos } : { tipo: 'error', codigo: r.codigo });
    });
    return () => {
      vigente = false;
    };
  }, [enlace, intento]);

  function reiniciar() {
    setServicio(null);
    setHora(null);
    setReserva(null);
    setAvisoHoraTomada(false);
  }

  let contenido;
  if (carga.tipo === 'cargando') {
    contenido = <Cargando />;
  } else if (carga.tipo === 'error') {
    contenido =
      carga.codigo === 'NEGOCIO_NO_EXISTE' ? (
        <MensajeError codigo="NEGOCIO_NO_EXISTE" />
      ) : (
        <MensajeError codigo={carga.codigo} onReintentar={() => setIntento((i) => i + 1)} />
      );
  } else {
    const { negocio } = carga;
    const sinAgenda = !negocio.tieneHorario || negocio.servicios.length === 0;

    if (reserva) {
      contenido = <ConfirmacionReserva reserva={reserva} onOtraReserva={reiniciar} />;
    } else if (sinAgenda) {
      contenido = (
        <p className="rounded-xl bg-slate-100 p-4 text-slate-700">
          Este negocio todavía no tiene servicios u horario para reservar en línea. Escríbele directamente para
          pedir tu cita.
        </p>
      );
    } else if (!servicio) {
      contenido = (
        <section>
          <h2 className="mb-2 font-semibold text-marca-oscuro">Elige el servicio</h2>
          <ul className="flex flex-col gap-2">
            {negocio.servicios.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setServicio(s)}
                  className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-slate-300
                    bg-white p-4 text-left hover:border-marca-azul focus:outline-none focus-visible:ring-4
                    focus-visible:ring-marca-cian/60"
                >
                  <span className="font-semibold text-marca-oscuro">{s.nombre}</span>
                  <span className="shrink-0 text-sm text-slate-600">
                    {formatearPesos(s.precioCop)} · {s.duracionMin} min
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      );
    } else if (!hora) {
      contenido = (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-100 p-4">
            <div>
              <p className="font-semibold text-marca-oscuro">{servicio.nombre}</p>
              <p className="text-sm text-slate-600">
                {formatearPesos(servicio.precioCop)} · {servicio.duracionMin} min
              </p>
            </div>
            <button
              type="button"
              onClick={() => setServicio(null)}
              className="min-h-12 shrink-0 font-semibold text-marca-azul underline underline-offset-4"
            >
              Cambiar
            </button>
          </div>
          {avisoHoraTomada && <MensajeError mensaje={mensajeDeError('HORA_NO_DISPONIBLE')} />}
          <SelectorDia
            seleccionado={fecha}
            onElegir={(f) => {
              setFecha(f);
              setAvisoHoraTomada(false);
            }}
          />
          <ListaHoras
            enlace={negocio.enlace}
            fecha={fecha}
            duracionMin={servicio.duracionMin}
            recarga={recargaHoras}
            onElegir={(h) => {
              setHora(h);
              setAvisoHoraTomada(false);
            }}
          />
        </div>
      );
    } else {
      contenido = (
        <FormularioReserva
          key={hora.getTime()}
          enlace={negocio.enlace}
          servicio={servicio}
          inicio={hora}
          onReservada={setReserva}
          onCambiarHora={() => setHora(null)}
          onHoraNoDisponible={() => {
            setHora(null);
            setAvisoHoraTomada(true);
            setRecargaHoras((n) => n + 1);
          }}
        />
      );
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-4">
        <header>
          <p className="text-sm text-slate-600">Reserva tu cita en</p>
          <h1 className="text-2xl font-bold text-marca-oscuro">
            {carga.tipo === 'listo' ? carga.negocio.nombre : 'Reserva tu cita'}
          </h1>
        </header>
        {contenido}
      </main>
      <footer className="py-4 text-center text-sm text-slate-500">Hecho con Negocio al Clic</footer>
    </div>
  );
}
