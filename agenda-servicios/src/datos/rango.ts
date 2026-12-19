/** Convierte un tstzrange de Postgres ('["2026-12-11 15:00:00+00","…")') en instantes. */
import type { Rango } from '../dominio/disponibilidad';

const INSTANTE = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(?:\.\d+)?)([+-]\d{2})(?::?(\d{2}))?$/;

function instante(texto: string): Date {
  const m = INSTANTE.exec(texto.trim().replace(/^"|"$/g, ''));
  if (!m) throw new Error(`Instante no reconocido: ${texto}`);
  const [, fecha, hora, horasDesfase, minutosDesfase = '00'] = m;
  return new Date(`${fecha}T${hora}${horasDesfase}:${minutosDesfase}`);
}

export function rangoDesdeTexto(texto: string): Rango {
  const m = /^[[(](.+),(.+)[\])]$/.exec(texto.trim());
  if (!m) throw new Error(`Rango no reconocido: ${texto}`);
  return { inicio: instante(m[1]!), fin: instante(m[2]!) };
}
