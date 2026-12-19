/**
 * WhatsApp de Colombia (FR-018, FR-026). Se guarda siempre como '573XXXXXXXXX' para que el límite
 * de 2 citas (FR-031) reconozca el mismo número escrito de formas distintas.
 * crear_reserva aplica la misma regla en SQL.
 */

/** '300 123-4567', '+57 3001234567' o '573001234567' → '573001234567'; si no es celular, null. */
export function normalizarWhatsapp(entrada: string): string | null {
  const digitos = entrada.replace(/\D/g, '');
  const completo = digitos.length === 10 ? `57${digitos}` : digitos;
  return /^573\d{9}$/.test(completo) ? completo : null;
}
