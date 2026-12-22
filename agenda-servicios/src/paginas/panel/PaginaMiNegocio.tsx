/**
 * Mi negocio (ruta /panel/negocio, US2, FR-002): editar nombre y enlace con disponibilidad en vivo,
 * aviso antes de cambiar el enlace, y copiar o compartir el enlace de la página.
 */
import { useState, type FormEvent } from 'react';
import { Boton } from '../../componentes/Boton';
import { Campo } from '../../componentes/Campo';
import { CampoEnlace, useEstadoEnlace } from '../../componentes/CampoEnlace';
import { MensajeError } from '../../componentes/MensajeError';
import { useNegocio, useRecargarNegocio } from '../../componentes/RutaProtegida';
import { mensajeDeError } from '../../dominio/errores';
import { actualizarNegocio } from '../../datos/negocio';
import { EncabezadoPanel } from './EncabezadoPanel';

export default function PaginaMiNegocio() {
  const negocio = useNegocio();
  const recargarNegocio = useRecargarNegocio();
  const [nombre, setNombre] = useState(negocio.nombre);
  const [enlace, setEnlace] = useState(negocio.enlace);
  const estadoEnlace = useEstadoEnlace(enlace, negocio.enlace);
  const [confirmando, setConfirmando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [copiado, setCopiado] = useState(false);

  const urlPublica = `${window.location.origin}/${negocio.enlace}`;
  const cambiaEnlace = enlace !== negocio.enlace;
  const hayCambios = nombre.trim() !== negocio.nombre || cambiaEnlace;
  const enlaceListo = !cambiaEnlace || estadoEnlace.tipo === 'disponible';

  async function guardar() {
    setGuardando(true);
    setAviso(null);
    const r = await actualizarNegocio(negocio.id, { nombre, enlace });
    setGuardando(false);
    setConfirmando(false);
    if (r.ok) {
      setAviso({ tipo: 'ok', texto: cambiaEnlace ? 'Listo. Comparte tu enlace nuevo con tus clientes.' : 'Cambios guardados.' });
      recargarNegocio();
    } else {
      setAviso({ tipo: 'error', texto: mensajeDeError(r.codigo, r.detalle) });
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (nombre.trim().length < 2) {
      setAviso({ tipo: 'error', texto: 'Escribe el nombre de tu negocio.' });
      return;
    }
    if (!enlaceListo) {
      setAviso({ tipo: 'error', texto: 'Elige un enlace disponible.' });
      return;
    }
    if (cambiaEnlace) setConfirmando(true);
    else guardar();
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(urlPublica);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setAviso({ tipo: 'error', texto: 'No se pudo copiar. Mantén presionado el enlace para copiarlo.' });
    }
  }

  const puedeCompartir = typeof navigator !== 'undefined' && 'share' in navigator;

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <EncabezadoPanel titulo="Mi negocio" />

      <section className="flex flex-col gap-2 rounded-xl bg-slate-100 p-4">
        <h2 className="font-semibold text-marca-oscuro">Tu página de reservas</h2>
        <a href={urlPublica} target="_blank" rel="noopener noreferrer" className="break-all text-marca-azul underline underline-offset-4">
          {urlPublica}
        </a>
        <div className="grid grid-cols-2 gap-2">
          <Boton variante="secundario" onClick={copiar}>
            {copiado ? '✓ Copiado' : 'Copiar enlace'}
          </Boton>
          {puedeCompartir ? (
            <Boton
              variante="secundario"
              onClick={() =>
                navigator.share({ title: negocio.nombre, text: `Reserva tu cita en ${negocio.nombre}`, url: urlPublica }).catch(() => {})
              }
            >
              Compartir
            </Boton>
          ) : (
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Reserva tu cita en ${negocio.nombre}: ${urlPublica}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 font-semibold text-marca-oscuro"
            >
              Por WhatsApp
            </a>
          )}
        </div>
      </section>

      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        <Campo etiqueta="Nombre del negocio" maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <CampoEnlace valor={enlace} onCambiar={setEnlace} estado={estadoEnlace} />

        {aviso?.tipo === 'ok' && (
          <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
            {aviso.texto}
          </p>
        )}
        {aviso?.tipo === 'error' && <MensajeError mensaje={aviso.texto} />}

        {confirmando ? (
          <div className="flex flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4">
            <p className="text-marca-oscuro">Tu enlace anterior dejará de funcionar. Comparte el nuevo con tus clientes.</p>
            <Boton cargando={guardando} onClick={guardar}>
              Sí, cambiar el enlace
            </Boton>
            <Boton variante="secundario" disabled={guardando} onClick={() => setConfirmando(false)}>
              No, dejar el actual
            </Boton>
          </div>
        ) : (
          <Boton type="submit" cargando={guardando} disabled={!hayCambios}>
            {hayCambios ? 'Guardar cambios' : 'Sin cambios'}
          </Boton>
        )}
      </form>
    </main>
  );
}
