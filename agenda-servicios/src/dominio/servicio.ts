/** Servicios del negocio (FR-005 a FR-007). La base repite estas reglas con CHECK. */
import { formatearPesos } from './formato';

export const NOMBRE_SERVICIO_MAXIMO = 60;
export const DURACION_MINIMA = 5;
export const DURACION_MAXIMA = 480;

export type CampoServicio = 'nombre' | 'precio' | 'duracion';

export interface DatosServicio {
  nombre: string;
  precioCop: number;
  duracionMin: number;
}

/**
 * Revisa lo que escribió el profesional. El precio acepta '$ 30.000' o '30000' (pesos enteros,
 * punto como separador de miles); la duración, minutos enteros de 5 a 480.
 */
export function validarServicio(entrada: {
  nombre: string;
  precio: string;
  duracion: string;
}): { ok: true; datos: DatosServicio } | { ok: false; errores: { campo: CampoServicio; mensaje: string }[] } {
  const errores: { campo: CampoServicio; mensaje: string }[] = [];

  const nombre = entrada.nombre.trim();
  if (nombre.length === 0 || nombre.length > NOMBRE_SERVICIO_MAXIMO) {
    errores.push({ campo: 'nombre', mensaje: `Escribe el nombre del servicio (máximo ${NOMBRE_SERVICIO_MAXIMO} letras).` });
  }

  const precioTexto = entrada.precio.replace(/[\s$]/g, '');
  const precioValido = /^(\d{1,3}(\.\d{3})+|\d+)$/.test(precioTexto);
  const precioCop = precioValido ? Number(precioTexto.replace(/\./g, '')) : NaN;
  if (!precioValido) {
    errores.push({ campo: 'precio', mensaje: 'Escribe el precio en pesos, sin decimales. Ejemplo: 30.000.' });
  }

  const duracionTexto = entrada.duracion.trim();
  const duracionMin = /^\d+$/.test(duracionTexto) ? Number(duracionTexto) : NaN;
  if (!(duracionMin >= DURACION_MINIMA && duracionMin <= DURACION_MAXIMA)) {
    errores.push({
      campo: 'duracion',
      mensaje: `La duración va en minutos, de ${DURACION_MINIMA} a ${DURACION_MAXIMA}.`,
    });
  }

  return errores.length === 0 ? { ok: true, datos: { nombre, precioCop, duracionMin } } : { ok: false, errores };
}

/** 'Corte clásico · $30.000 · 30 min' (US2-3). */
export function textoServicio(s: DatosServicio): string {
  return `${s.nombre} · ${formatearPesos(s.precioCop)} · ${s.duracionMin} min`;
}
