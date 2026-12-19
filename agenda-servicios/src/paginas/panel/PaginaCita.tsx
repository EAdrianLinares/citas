/**
 * Detalle de una cita (ruta /panel/cita/:id, US3-2 a US3-4 y US3-6): marcar "Atendido",
 * "No llegó" o cancelar (máximo 2 toques desde la agenda; cancelar pide confirmación), corregir
 * un estado y borrar los datos del cliente con confirmación.
 */
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Boton } from '../../componentes/Boton';
import { Cargando } from '../../componentes/Cargando';
import { MensajeError } from '../../componentes/MensajeError';
import { useNegocio } from '../../componentes/RutaProtegida';
import { fechaEnBogota } from '../../dominio/fechas';
import { formatearFecha, formatearHora, formatearPesos } from '../../dominio/formato';
import { etiquetaCita, type Estado } from '../../dominio/resumen';
import { enlaceWhatsapp } from '../../dominio/whatsapp';
import { borrarDatosCliente, cambiarEstado, obtenerCita, type CitaAgenda } from '../../datos/panel';
import type { CodigoObtenido } from '../../datos/errores';
import { EtiquetaEstado } from './EtiquetaEstado';

type Carga = { tipo: 'cargando' } | { tipo: 'error'; codigo: CodigoObtenido } | { tipo: 'listo'; cita: CitaAgenda };
type Aviso = { tipo: 'ok'; texto: string } | { tipo: 'error'; texto?: string; codigo?: CodigoObtenido };

/** '573001234567' → '300 123 4567'. */
function whatsappLegible(numero: string): string {
  const local = numero.slice(2);
  return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

const TEXTO_OK: Record<Estado, string> = {
  atendida: 'Cita marcada como atendida.',
  no_llego: 'Cita marcada como "No llegó".',
  cancelada: 'Cita cancelada. La hora quedó libre para otros clientes.',
  reservada: 'La cita volvió a quedar reservada.',
};

export default function PaginaCita() {
  const { id = '' } = useParams();
  const negocio = useNegocio();
  const [carga, setCarga] = useState<Carga>({ tipo: 'cargando' });
  const [intento, setIntento] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [confirmando, setConfirmando] = useState<'cancelar' | 'borrar' | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  useEffect(() => {
    let vigente = true;
    obtenerCita(id).then((r) => {
      if (vigente) setCarga(r.ok ? { tipo: 'listo', cita: r.datos } : { tipo: 'error', codigo: r.codigo });
    });
    return () => {
      vigente = false;
    };
  }, [id, intento]);

  const volver = (dia?: string) => (
    <Link
      to={dia ? `/panel?dia=${dia}` : '/panel'}
      className="min-h-12 py-3 text-center font-semibold text-marca-azul underline underline-offset-4"
    >
      Volver a la agenda
    </Link>
  );

  if (carga.tipo === 'cargando') return <Cargando />;
  if (carga.tipo === 'error') {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-4 p-4">
        <MensajeError
          codigo={carga.codigo}
          onReintentar={carga.codigo === 'CITA_NO_EXISTE' ? undefined : () => setIntento((i) => i + 1)}
        />
        {volver()}
      </main>
    );
  }

  const { cita } = carga;
  const etiqueta = etiquetaCita(cita, new Date());

  async function marcar(estado: Estado) {
    setGuardando(true);
    setAviso(null);
    const r = await cambiarEstado(cita.id, estado);
    setGuardando(false);
    setConfirmando(null);
    if (r.ok) {
      setCarga({ tipo: 'listo', cita: { ...cita, estado } });
      setAviso({ tipo: 'ok', texto: TEXTO_OK[estado] });
    } else if (r.codigo === 'HORA_NO_DISPONIBLE') {
      setAviso({ tipo: 'error', texto: 'Esa hora ya fue tomada por otra cita, así que esta no se puede reactivar.' });
    } else {
      setAviso({ tipo: 'error', codigo: r.codigo });
    }
  }

  async function borrar() {
    setGuardando(true);
    setAviso(null);
    const r = await borrarDatosCliente(cita.id);
    setGuardando(false);
    setConfirmando(null);
    if (!r.ok) {
      setAviso({ tipo: 'error', codigo: r.codigo });
      return;
    }
    const { citasAnonimizadas: a, citasCanceladas: c } = r.datos;
    setAviso({
      tipo: 'ok',
      texto:
        `Datos del cliente borrados en ${a} ${a === 1 ? 'cita' : 'citas'}.` +
        (c === 1 ? ' Se canceló 1 cita futura.' : c > 1 ? ` Se cancelaron ${c} citas futuras.` : ''),
    });
    setIntento((i) => i + 1); // recargar: el estado pudo pasar a cancelada
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-600 first-letter:uppercase">{formatearFecha(cita.inicio)}</p>
          <h1 className="text-2xl font-bold text-marca-oscuro">
            {formatearHora(cita.inicio)} – {formatearHora(cita.fin)}
          </h1>
        </div>
        <EtiquetaEstado etiqueta={etiqueta} />
      </header>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl bg-slate-100 p-4 text-marca-oscuro">
        <dt className="text-slate-600">Cliente</dt>
        <dd className="font-semibold">{cita.cliente ?? <em className="font-normal text-slate-500">Cliente eliminado</em>}</dd>
        {cita.whatsapp && (
          <>
            <dt className="text-slate-600">WhatsApp</dt>
            <dd>{whatsappLegible(cita.whatsapp)}</dd>
          </>
        )}
        <dt className="text-slate-600">Servicio</dt>
        <dd>{cita.servicio}</dd>
        <dt className="text-slate-600">Valor</dt>
        <dd>{formatearPesos(cita.precioCop)}</dd>
      </dl>

      {aviso?.tipo === 'ok' && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          {aviso.texto}
        </p>
      )}
      {aviso?.tipo === 'error' && <MensajeError mensaje={aviso.texto} codigo={aviso.codigo} />}

      {confirmando === 'cancelar' ? (
        <div className="flex flex-col gap-2 rounded-xl border border-red-200 p-4">
          <p className="text-marca-oscuro">¿Cancelar esta cita? La hora quedará libre para otros clientes.</p>
          <Boton variante="peligro" cargando={guardando} onClick={() => marcar('cancelada')}>
            Sí, cancelar la cita
          </Boton>
          <Boton variante="secundario" disabled={guardando} onClick={() => setConfirmando(null)}>
            No, dejarla
          </Boton>
        </div>
      ) : confirmando === 'borrar' ? (
        <div className="flex flex-col gap-2 rounded-xl border border-red-200 p-4">
          <p className="text-marca-oscuro">
            ¿Borrar el nombre y el WhatsApp de este cliente? Se borran de todas sus citas en tu negocio y sus citas
            futuras se cancelan. No se puede deshacer.
          </p>
          <Boton variante="peligro" cargando={guardando} onClick={borrar}>
            Sí, borrar sus datos
          </Boton>
          <Boton variante="secundario" disabled={guardando} onClick={() => setConfirmando(null)}>
            No, conservarlos
          </Boton>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {cita.estado === 'reservada' && cita.cliente && cita.whatsapp && (
            <div className="grid grid-cols-2 gap-2">
              {(['confirmar', 'recordar'] as const).map((tipo) => (
                <a
                  key={tipo}
                  href={enlaceWhatsapp(tipo, {
                    whatsapp: cita.whatsapp!,
                    cliente: cita.cliente!,
                    negocio: negocio.nombre,
                    servicio: cita.servicio,
                    inicio: cita.inicio,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-12 items-center justify-center rounded-xl bg-emerald-600 px-3 py-3 text-center
                    text-sm font-semibold text-white hover:bg-emerald-700 focus:outline-none focus-visible:ring-4
                    focus-visible:ring-marca-cian/60"
                >
                  {tipo === 'confirmar' ? 'Confirmar por WhatsApp' : 'Recordar por WhatsApp'}
                </a>
              ))}
            </div>
          )}
          {cita.estado !== 'atendida' && cita.estado !== 'cancelada' && (
            <Boton cargando={guardando} onClick={() => marcar('atendida')}>
              Atendido
            </Boton>
          )}
          {cita.estado !== 'no_llego' && cita.estado !== 'cancelada' && (
            <Boton variante="secundario" disabled={guardando} onClick={() => marcar('no_llego')}>
              No llegó
            </Boton>
          )}
          {cita.estado !== 'reservada' && (
            <Boton variante="secundario" disabled={guardando} onClick={() => marcar('reservada')}>
              {cita.estado === 'cancelada' ? 'Reactivar la cita' : 'Volver a "Reservada"'}
            </Boton>
          )}
          {cita.estado !== 'cancelada' && (
            <Boton variante="peligro" disabled={guardando} onClick={() => setConfirmando('cancelar')}>
              Cancelar cita
            </Boton>
          )}
          {cita.cliente && (
            <button
              type="button"
              disabled={guardando}
              onClick={() => setConfirmando('borrar')}
              className="mt-2 min-h-12 font-semibold text-red-700 underline underline-offset-4"
            >
              Borrar datos del cliente
            </button>
          )}
        </div>
      )}

      {volver(fechaEnBogota(cita.inicio))}
    </main>
  );
}
