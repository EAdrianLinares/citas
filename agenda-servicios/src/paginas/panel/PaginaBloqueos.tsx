/**
 * Bloqueos de tiempo (ruta /panel/bloqueos, US4, FR-009, FR-010): en una fecha, el día completo o
 * un rango de horas, con nota opcional ("Almuerzo"). Si hay una cita en ese rango, la base no deja
 * crear el bloqueo y el aviso dice a qué hora está la cita.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { Boton } from '../../componentes/Boton';
import { Campo } from '../../componentes/Campo';
import { Cargando } from '../../componentes/Cargando';
import { MensajeError } from '../../componentes/MensajeError';
import { useNegocio } from '../../componentes/RutaProtegida';
import { fechaEnBogota } from '../../dominio/fechas';
import { formatearFecha, formatearHora } from '../../dominio/formato';
import { rangoDiaCompleto } from '../../dominio/horario';
import { NOTA_MAXIMA, crearBloqueo, eliminarBloqueo, listarBloqueos, type BloqueoPanel } from '../../datos/panel';
import type { CodigoObtenido } from '../../datos/errores';
import { EncabezadoPanel } from './EncabezadoPanel';

type Carga = { tipo: 'cargando' } | { tipo: 'error'; codigo: CodigoObtenido } | { tipo: 'listo'; bloqueos: BloqueoPanel[] };

const DIA_MS = 24 * 60 * 60 * 1000;

function esDiaCompleto(b: BloqueoPanel): boolean {
  const completo = rangoDiaCompleto(fechaEnBogota(b.inicio));
  return b.inicio.getTime() === completo.inicio.getTime() && b.fin.getTime() - b.inicio.getTime() === DIA_MS;
}

function textoHoras(b: BloqueoPanel): string {
  return esDiaCompleto(b) ? 'Día completo' : `${formatearHora(b.inicio)} a ${formatearHora(b.fin)}`;
}

export default function PaginaBloqueos() {
  const [carga, setCarga] = useState<Carga>({ tipo: 'cargando' });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    listarBloqueos().then((r) => {
      if (vigente) setCarga(r.ok ? { tipo: 'listo', bloqueos: r.datos } : { tipo: 'error', codigo: r.codigo });
    });
    return () => {
      vigente = false;
    };
  }, [intento]);

  const recargar = () => setIntento((i) => i + 1);

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <EncabezadoPanel titulo="Bloqueos de tiempo" />
      <p className="text-slate-700">Bloquea horas en las que no atiendes, como el almuerzo o una diligencia.</p>

      <FormularioBloqueo onCreado={recargar} />

      <h2 className="mt-2 font-semibold text-marca-oscuro">Próximos bloqueos</h2>
      {carga.tipo === 'cargando' && <Cargando />}
      {carga.tipo === 'error' && <MensajeError codigo={carga.codigo} onReintentar={recargar} />}
      {carga.tipo === 'listo' && carga.bloqueos.length === 0 && (
        <p className="rounded-xl bg-slate-100 p-4 text-slate-700">No tienes bloqueos próximos.</p>
      )}
      {carga.tipo === 'listo' && carga.bloqueos.length > 0 && (
        <ul className="flex flex-col gap-2">
          {carga.bloqueos.map((b) => (
            <FilaBloqueo key={b.id} bloqueo={b} onEliminado={recargar} />
          ))}
        </ul>
      )}
    </main>
  );
}

function FilaBloqueo({ bloqueo, onEliminado }: { bloqueo: BloqueoPanel; onEliminado: () => void }) {
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState<CodigoObtenido | null>(null);

  async function eliminar() {
    setError(null);
    setEliminando(true);
    const r = await eliminarBloqueo(bloqueo.id);
    setEliminando(false);
    if (r.ok) onEliminado();
    else setError(r.codigo);
  }

  return (
    <li className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-marca-oscuro first-letter:uppercase">{formatearFecha(bloqueo.inicio)}</p>
          <p className="text-slate-700">{textoHoras(bloqueo)}</p>
          {bloqueo.nota && <p className="break-words text-sm text-slate-600">{bloqueo.nota}</p>}
        </div>
        <div className="w-28 shrink-0">
          <Boton variante="secundario" cargando={eliminando} onClick={eliminar}>
            Eliminar
          </Boton>
        </div>
      </div>
      {error && <MensajeError codigo={error} />}
    </li>
  );
}

function FormularioBloqueo({ onCreado }: { onCreado: () => void }) {
  const negocio = useNegocio();
  const hoy = fechaEnBogota(new Date());
  const [fecha, setFecha] = useState(hoy);
  const [diaCompleto, setDiaCompleto] = useState(false);
  const [desde, setDesde] = useState('13:00');
  const [hasta, setHasta] = useState('14:00');
  const [nota, setNota] = useState('');
  const [errorHoras, setErrorHoras] = useState<string | null>(null);
  const [errorFecha, setErrorFecha] = useState<string | null>(null);
  const [error, setError] = useState<{ codigo: CodigoObtenido; detalle?: Record<string, string> } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [creado, setCreado] = useState(false);

  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    if (guardando) return;
    setError(null);
    setCreado(false);
    const fechaValida = /^\d{4}-\d{2}-\d{2}$/.test(fecha) && fecha >= hoy;
    const horasValidas = diaCompleto || (desde !== '' && hasta !== '' && desde < hasta);
    setErrorFecha(fechaValida ? null : 'Elige una fecha de hoy en adelante.');
    setErrorHoras(horasValidas ? null : 'La hora final debe ser después de la inicial.');
    if (!fechaValida || !horasValidas) return;

    const rango = diaCompleto
      ? rangoDiaCompleto(fecha)
      : { inicio: new Date(`${fecha}T${desde}:00-05:00`), fin: new Date(`${fecha}T${hasta}:00-05:00`) };
    setGuardando(true);
    const r = await crearBloqueo(negocio.id, { ...rango, nota });
    setGuardando(false);
    if (!r.ok) {
      setError({ codigo: r.codigo, detalle: r.detalle });
      return;
    }
    setNota('');
    setCreado(true);
    onCreado();
  }

  return (
    <form onSubmit={guardar} noValidate className="flex flex-col gap-4 rounded-xl border border-slate-200 p-4">
      <h2 className="font-semibold text-marca-oscuro">Nuevo bloqueo</h2>
      <Campo
        etiqueta="Fecha"
        type="date"
        min={hoy}
        value={fecha}
        onChange={(e) => setFecha(e.target.value)}
        error={errorFecha ?? undefined}
      />

      <label className="flex min-h-12 items-center gap-3 text-marca-oscuro">
        <input
          type="checkbox"
          checked={diaCompleto}
          onChange={(e) => setDiaCompleto(e.target.checked)}
          className="h-6 w-6 shrink-0 accent-marca-azul"
        />
        Todo el día
      </label>

      {!diaCompleto && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <input
              type="time"
              step={1800}
              aria-label="Desde"
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
              className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 px-2 text-base"
            />
            <span className="text-slate-500">a</span>
            <input
              type="time"
              step={1800}
              aria-label="Hasta"
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
              className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 px-2 text-base"
            />
          </div>
          {errorHoras && <p className="text-sm text-red-700">{errorHoras}</p>}
        </div>
      )}

      <Campo
        etiqueta="Nota (opcional)"
        maxLength={NOTA_MAXIMA}
        placeholder="Almuerzo"
        value={nota}
        onChange={(e) => setNota(e.target.value)}
      />

      {error && <MensajeError codigo={error.codigo} datos={error.detalle} />}
      {creado && (
        <p role="status" className="rounded-xl bg-green-50 p-4 text-green-800">
          Bloqueo creado. Tus clientes ya no verán esas horas.
        </p>
      )}
      <Boton type="submit" cargando={guardando}>
        Crear bloqueo
      </Boton>
    </form>
  );
}
