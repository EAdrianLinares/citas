/** Datos del formulario de reserva (FR-017 a FR-019) y mensaje de confirmación (FR-022). */
import { formatearFecha, formatearHora } from './formato';
import { normalizarWhatsapp } from './whatsapp';

export type CampoReserva = 'nombre' | 'whatsapp' | 'privacidad';
export type ErrorDeCampo = { campo: CampoReserva; mensaje: string };

export const NOMBRE_MAXIMO = 80;

/** Revisa los datos antes de enviarlos; crear_reserva vuelve a validarlos en la base. */
export function validarDatosReserva(d: {
  nombre: string;
  whatsapp: string;
  aceptaPrivacidad: boolean;
}): { ok: true; whatsapp: string } | { ok: false; errores: ErrorDeCampo[] } {
  const errores: ErrorDeCampo[] = [];
  const nombre = d.nombre.trim();
  if (nombre.length === 0) {
    errores.push({ campo: 'nombre', mensaje: 'Escribe tu nombre.' });
  } else if (nombre.length > NOMBRE_MAXIMO) {
    errores.push({ campo: 'nombre', mensaje: `Tu nombre puede tener máximo ${NOMBRE_MAXIMO} letras.` });
  }
  const whatsapp = normalizarWhatsapp(d.whatsapp);
  if (!whatsapp) {
    errores.push({
      campo: 'whatsapp',
      mensaje: 'Escribe un celular de 10 dígitos que empiece por 3. Ejemplo: 300 123 4567.',
    });
  }
  if (!d.aceptaPrivacidad) {
    errores.push({ campo: 'privacidad', mensaje: 'Para reservar, acepta el aviso de privacidad.' });
  }
  return errores.length === 0 && whatsapp ? { ok: true, whatsapp } : { ok: false, errores };
}

/** 'Tu cita de Corte clásico en Barbería El Parche es el viernes 11 de diciembre a las 3:00 p. m.' */
export function mensajeConfirmacion(r: { negocio: string; servicio: string; inicio: Date }): string {
  const hora = formatearHora(r.inicio);
  const articulo = hora.startsWith('1:') ? 'a la' : 'a las';
  return `Tu cita de ${r.servicio} en ${r.negocio} es el ${formatearFecha(r.inicio)} ${articulo} ${hora}`;
}
