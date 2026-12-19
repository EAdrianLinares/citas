/**
 * WhatsApp de Colombia (FR-018, FR-026). Se guarda siempre como '573XXXXXXXXX' para que el límite
 * de 2 citas (FR-031) reconozca el mismo número escrito de formas distintas.
 * crear_reserva aplica la misma regla en SQL.
 */
import { aLaHora, formatearFecha } from './formato';

/** '300 123-4567', '+57 3001234567' o '573001234567' → '573001234567'; si no es celular, null. */
export function normalizarWhatsapp(entrada: string): string | null {
  const digitos = entrada.replace(/\D/g, '');
  const completo = digitos.length === 10 ? `57${digitos}` : digitos;
  return /^573\d{9}$/.test(completo) ? completo : null;
}

/**
 * Enlace que abre WhatsApp con el chat del cliente y el mensaje ya escrito (FR-026).
 * El profesional decide si lo envía; nada se manda solo.
 */
export function enlaceWhatsapp(
  tipo: 'confirmar' | 'recordar',
  cita: { whatsapp: string; cliente: string; negocio: string; servicio: string; inicio: Date },
): string {
  const cuando = `el ${formatearFecha(cita.inicio)} ${aLaHora(cita.inicio)}`;
  const texto =
    tipo === 'confirmar'
      ? `Hola ${cita.cliente}, te escribimos de ${cita.negocio} para confirmar tu cita de ${cita.servicio} ${cuando} ¿Nos confirmas que vienes?`
      : `Hola ${cita.cliente}, te recordamos tu cita de ${cita.servicio} en ${cita.negocio} ${cuando} ¡Te esperamos!`;
  return `https://wa.me/${cita.whatsapp}?text=${encodeURIComponent(texto)}`;
}
