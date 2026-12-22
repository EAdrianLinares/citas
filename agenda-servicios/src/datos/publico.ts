/**
 * Funciones públicas de la base (contracts/rpc.md) con tipos. Nunca lanzan: devuelven
 * { ok: true, datos } o { ok: false, codigo } para que la pantalla muestre el mensaje claro.
 */
import type { Rango } from '../dominio/disponibilidad';
import { codigoDeError } from './errores';
import type { Resultado } from './resultado';
import { supabase } from './supabase';

export type { Resultado };

export interface ServicioPublico {
  id: string;
  nombre: string;
  precioCop: number;
  duracionMin: number;
}

export interface NegocioPublico {
  nombre: string;
  enlace: string;
  tieneHorario: boolean;
  servicios: ServicioPublico[];
}

export interface DisponibilidadDia {
  fecha: string;
  ahora: Date;
  rangosAtencion: Rango[];
  bloqueos: Rango[];
  ocupados: Rango[];
}

export interface ReservaCreada {
  citaId: string;
  negocio: string;
  servicio: string;
  inicio: Date;
  fin: Date;
  precioCop: number;
}

type RangoIso = { inicio: string; fin: string };

const LIMITE_MS = 15_000;

const aRangos = (rangos: RangoIso[]): Rango[] =>
  rangos.map((r) => ({ inicio: new Date(r.inicio), fin: new Date(r.fin) }));

async function llamar<T>(funcion: string, parametros: Record<string, unknown>): Promise<Resultado<T>> {
  try {
    // Sin respuesta en 15 s se informa "sin conexión" en vez de dejar la pantalla esperando.
    // Reintentar crear_reserva es seguro: el mismo solicitud_id devuelve la misma cita.
    const { data, error } = await supabase.rpc(funcion, parametros).abortSignal(AbortSignal.timeout(LIMITE_MS));
    if (error) return { ok: false, codigo: codigoDeError(error) };
    return { ok: true, datos: data as T };
  } catch (e) {
    return { ok: false, codigo: codigoDeError(e) };
  }
}

export async function obtenerNegocio(enlace: string): Promise<Resultado<NegocioPublico>> {
  const r = await llamar<{
    nombre: string;
    enlace: string;
    tiene_horario: boolean;
    servicios: { id: string; nombre: string; precio_cop: number; duracion_min: number }[];
  }>('negocio_publico', { p_enlace: enlace });
  if (!r.ok) return r;
  return {
    ok: true,
    datos: {
      nombre: r.datos.nombre,
      enlace: r.datos.enlace,
      tieneHorario: r.datos.tiene_horario,
      servicios: r.datos.servicios.map((s) => ({
        id: s.id,
        nombre: s.nombre,
        precioCop: s.precio_cop,
        duracionMin: s.duracion_min,
      })),
    },
  };
}

/** `fecha` en 'YYYY-MM-DD' (día de Colombia). */
export async function obtenerDisponibilidad(enlace: string, fecha: string): Promise<Resultado<DisponibilidadDia>> {
  const r = await llamar<{
    fecha: string;
    ahora: string;
    rangos_atencion: RangoIso[];
    bloqueos: RangoIso[];
    ocupados: RangoIso[];
  }>('disponibilidad_publica', { p_enlace: enlace, p_fecha: fecha });
  if (!r.ok) return r;
  return {
    ok: true,
    datos: {
      fecha: r.datos.fecha,
      ahora: new Date(r.datos.ahora),
      rangosAtencion: aRangos(r.datos.rangos_atencion),
      bloqueos: aRangos(r.datos.bloqueos),
      ocupados: aRangos(r.datos.ocupados),
    },
  };
}

export async function crearReserva(d: {
  enlace: string;
  servicioId: string;
  inicio: Date;
  nombre: string;
  whatsapp: string;
  aceptaPrivacidad: boolean;
  solicitudId: string;
}): Promise<Resultado<ReservaCreada>> {
  const r = await llamar<{
    cita_id: string;
    negocio: string;
    servicio: string;
    inicio: string;
    fin: string;
    precio_cop: number;
  }>('crear_reserva', {
    p_enlace: d.enlace,
    p_servicio_id: d.servicioId,
    p_inicio: d.inicio.toISOString(),
    p_nombre: d.nombre,
    p_whatsapp: d.whatsapp,
    p_acepta_privacidad: d.aceptaPrivacidad,
    p_solicitud_id: d.solicitudId,
  });
  if (!r.ok) return r;
  return {
    ok: true,
    datos: {
      citaId: r.datos.cita_id,
      negocio: r.datos.negocio,
      servicio: r.datos.servicio,
      inicio: new Date(r.datos.inicio),
      fin: new Date(r.datos.fin),
      precioCop: r.datos.precio_cop,
    },
  };
}
