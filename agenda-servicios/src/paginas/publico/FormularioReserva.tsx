/**
 * Datos del cliente y confirmación (FR-017 a FR-021). Un `solicitud_id` por intento: si la
 * conexión falla y el cliente vuelve a tocar "Confirmar", la base devuelve la misma cita en vez
 * de duplicarla (research.md R9).
 */
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Boton } from '../../componentes/Boton';
import { Campo } from '../../componentes/Campo';
import { MensajeError } from '../../componentes/MensajeError';
import { formatearFecha, formatearHora, formatearPesos } from '../../dominio/formato';
import { validarDatosReserva, NOMBRE_MAXIMO, type CampoReserva } from '../../dominio/reserva';
import { crearReserva, type ReservaCreada, type ServicioPublico } from '../../datos/publico';
import type { CodigoObtenido } from '../../datos/errores';
import { nuevoUuid } from '../../datos/uuid';

interface Props {
  enlace: string;
  servicio: ServicioPublico;
  inicio: Date;
  onReservada: (reserva: ReservaCreada) => void;
  /** La hora se ocupó mientras el cliente escribía: volver a las horas actualizadas. */
  onHoraNoDisponible: () => void;
  onCambiarHora: () => void;
}

export function FormularioReserva({ enlace, servicio, inicio, onReservada, onHoraNoDisponible, onCambiarHora }: Props) {
  const [nombre, setNombre] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [aceptaPrivacidad, setAceptaPrivacidad] = useState(false);
  const [errores, setErrores] = useState<Partial<Record<CampoReserva, string>>>({});
  const [errorServidor, setErrorServidor] = useState<CodigoObtenido | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [solicitudId] = useState(nuevoUuid);

  async function confirmar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    setErrorServidor(null);

    const validacion = validarDatosReserva({ nombre, whatsapp, aceptaPrivacidad });
    if (!validacion.ok) {
      setErrores(Object.fromEntries(validacion.errores.map((e) => [e.campo, e.mensaje])));
      return;
    }
    setErrores({});

    setEnviando(true);
    const r = await crearReserva({
      enlace,
      servicioId: servicio.id,
      inicio,
      nombre: nombre.trim(),
      whatsapp: validacion.whatsapp,
      aceptaPrivacidad,
      solicitudId,
    });
    setEnviando(false);

    if (r.ok) {
      onReservada(r.datos);
    } else if (r.codigo === 'HORA_NO_DISPONIBLE' || r.codigo === 'HORA_PASADA' || r.codigo === 'FUERA_DE_HORARIO') {
      onHoraNoDisponible();
    } else {
      setErrorServidor(r.codigo);
    }
  }

  return (
    <form onSubmit={confirmar} noValidate className="flex flex-col gap-4">
      <div className="rounded-xl bg-slate-100 p-4 text-marca-oscuro">
        <p className="font-semibold">{servicio.nombre}</p>
        <p className="first-letter:uppercase">
          {formatearFecha(inicio)}, {formatearHora(inicio)}
        </p>
        <p className="text-slate-600">
          {formatearPesos(servicio.precioCop)} · {servicio.duracionMin} min
        </p>
        <button
          type="button"
          onClick={onCambiarHora}
          className="mt-1 min-h-12 font-semibold text-marca-azul underline underline-offset-4"
        >
          Cambiar día u hora
        </button>
      </div>

      <Campo
        etiqueta="Tu nombre"
        name="nombre"
        autoComplete="name"
        maxLength={NOMBRE_MAXIMO}
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        error={errores.nombre}
      />
      <Campo
        etiqueta="Tu WhatsApp"
        name="whatsapp"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="300 123 4567"
        ayuda="El negocio te escribirá a este número para confirmar tu cita."
        value={whatsapp}
        onChange={(e) => setWhatsapp(e.target.value)}
        error={errores.whatsapp}
      />

      <div>
        <label className="flex min-h-12 items-start gap-3 text-marca-oscuro">
          <input
            type="checkbox"
            checked={aceptaPrivacidad}
            onChange={(e) => setAceptaPrivacidad(e.target.checked)}
            aria-invalid={errores.privacidad ? true : undefined}
            className="mt-1 h-6 w-6 shrink-0 accent-marca-azul"
          />
          <span>
            Acepto el{' '}
            <Link to="/privacidad" target="_blank" className="font-semibold text-marca-azul underline underline-offset-4">
              aviso de privacidad
            </Link>
            : mi nombre y WhatsApp se usan solo para gestionar esta cita.
          </span>
        </label>
        {errores.privacidad && <p className="mt-1 text-sm text-red-700">{errores.privacidad}</p>}
      </div>

      {errorServidor && <MensajeError codigo={errorServidor} />}

      <Boton type="submit" cargando={enviando}>
        Confirmar cita
      </Boton>
    </form>
  );
}
