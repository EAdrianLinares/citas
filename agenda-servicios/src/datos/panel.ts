/**
 * Datos del panel del profesional (contracts/rpc.md, "Operaciones directas sobre tablas").
 * RLS garantiza que solo ve y cambia lo de su negocio. Nunca lanzan: devuelven Resultado.
 */
import { formatearHora } from '../dominio/formato';
import { rangosSeCruzan, type RangoHoras } from '../dominio/horario';
import type { Estado } from '../dominio/resumen';
import { codigoDeError } from './errores';
import { rangoDesdeTexto } from './rango';
import type { Resultado } from './resultado';
import { supabase } from './supabase';

export interface CitaAgenda {
  id: string;
  inicio: Date;
  fin: Date;
  servicio: string;
  /** null si el cliente pidió borrar sus datos ("Cliente eliminado"). */
  cliente: string | null;
  whatsapp: string | null;
  estado: Estado;
  precioCop: number;
}

const COLUMNAS = 'id, rango, servicio_nombre, cliente_nombre, cliente_whatsapp, estado, precio_cop';

interface FilaCita {
  id: string;
  rango: string;
  servicio_nombre: string;
  cliente_nombre: string | null;
  cliente_whatsapp: string | null;
  estado: Estado;
  precio_cop: number;
}

function aCita(f: FilaCita): CitaAgenda {
  const { inicio, fin } = rangoDesdeTexto(f.rango);
  return {
    id: f.id,
    inicio,
    fin,
    servicio: f.servicio_nombre,
    cliente: f.cliente_nombre,
    whatsapp: f.cliente_whatsapp,
    estado: f.estado,
    precioCop: f.precio_cop,
  };
}

const fallo = (e: unknown) => ({ ok: false as const, codigo: codigoDeError(e) });

/** Citas (también canceladas) que tocan el día `fecha` ('YYYY-MM-DD' en Colombia), por hora. */
export async function agendaDelDia(fecha: string): Promise<Resultado<CitaAgenda[]>> {
  const inicioDia = new Date(`${fecha}T00:00:00-05:00`);
  const finDia = new Date(inicioDia.getTime() + 24 * 60 * 60 * 1000);
  try {
    const { data, error } = await supabase
      .from('citas')
      .select(COLUMNAS)
      .overlaps('rango', `[${inicioDia.toISOString()},${finDia.toISOString()})`)
      .order('rango');
    if (error) return fallo(error);
    return { ok: true, datos: (data as FilaCita[]).map(aCita) };
  } catch (e) {
    return fallo(e);
  }
}

export async function obtenerCita(id: string): Promise<Resultado<CitaAgenda>> {
  try {
    const { data, error } = await supabase.from('citas').select(COLUMNAS).eq('id', id).maybeSingle();
    // 22P02: el id de la ruta no es un uuid válido.
    if (error?.code === '22P02') return { ok: false, codigo: 'CITA_NO_EXISTE' };
    if (error) return fallo(error);
    if (!data) return { ok: false, codigo: 'CITA_NO_EXISTE' };
    return { ok: true, datos: aCita(data as FilaCita) };
  } catch (e) {
    return fallo(e);
  }
}

/** Cualquier cambio entre los cuatro estados está permitido para corregir errores (FR-025). */
export async function cambiarEstado(id: string, estado: Estado): Promise<Resultado<null>> {
  try {
    const { data, error } = await supabase.from('citas').update({ estado }).eq('id', id).select('id');
    if (error?.code === '22P02') return { ok: false, codigo: 'CITA_NO_EXISTE' };
    if (error) return fallo(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'CITA_NO_EXISTE' };
    return { ok: true, datos: null };
  } catch (e) {
    return fallo(e);
  }
}

export async function borrarDatosCliente(
  citaId: string,
): Promise<Resultado<{ citasAnonimizadas: number; citasCanceladas: number }>> {
  try {
    const { data, error } = await supabase.rpc('borrar_datos_cliente', { p_cita_id: citaId });
    if (error) return fallo(error);
    const r = data as { citas_anonimizadas: number; citas_canceladas: number };
    return { ok: true, datos: { citasAnonimizadas: r.citas_anonimizadas, citasCanceladas: r.citas_canceladas } };
  } catch (e) {
    return fallo(e);
  }
}

// ---------------------------------------------------------------------------------------------
// Servicios (US2-3, FR-005, FR-006)

export interface ServicioPanel {
  id: string;
  nombre: string;
  precioCop: number;
  duracionMin: number;
  activo: boolean;
}

/** 23514 = un CHECK de la base rechazó el dato (precio, duración, nombre). */
function falloServicio(error: { code?: string }) {
  return error.code === '23514' ? { ok: false as const, codigo: 'DATOS_INVALIDOS' as const } : fallo(error);
}

/** Todos los servicios del negocio, también los inactivos, por nombre. */
export async function listarServicios(): Promise<Resultado<ServicioPanel[]>> {
  try {
    const { data, error } = await supabase
      .from('servicios')
      .select('id, nombre, precio_cop, duracion_min, activo')
      .order('nombre')
      .order('id');
    if (error) return fallo(error);
    return {
      ok: true,
      datos: (data ?? []).map((s) => ({
        id: s.id as string,
        nombre: s.nombre as string,
        precioCop: s.precio_cop as number,
        duracionMin: s.duracion_min as number,
        activo: s.activo as boolean,
      })),
    };
  } catch (e) {
    return fallo(e);
  }
}

export async function crearServicio(
  negocioId: string,
  s: { nombre: string; precioCop: number; duracionMin: number },
): Promise<Resultado<{ id: string }>> {
  try {
    const { data, error } = await supabase
      .from('servicios')
      .insert({ negocio_id: negocioId, nombre: s.nombre, precio_cop: s.precioCop, duracion_min: s.duracionMin })
      .select('id')
      .single();
    if (error) return falloServicio(error);
    return { ok: true, datos: { id: data.id as string } };
  } catch (e) {
    return fallo(e);
  }
}

/** Editar o desactivar (activo = false). Un servicio con citas no se borra: se desactiva. */
export async function editarServicio(
  id: string,
  s: { nombre: string; precioCop: number; duracionMin: number; activo: boolean },
): Promise<Resultado<null>> {
  try {
    const { data, error } = await supabase
      .from('servicios')
      .update({ nombre: s.nombre, precio_cop: s.precioCop, duracion_min: s.duracionMin, activo: s.activo })
      .eq('id', id)
      .select('id');
    if (error?.code === '22P02') return { ok: false, codigo: 'SERVICIO_NO_DISPONIBLE' };
    if (error) return falloServicio(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'SERVICIO_NO_DISPONIBLE' };
    return { ok: true, datos: null };
  } catch (e) {
    return fallo(e);
  }
}

// ---------------------------------------------------------------------------------------------
// Horario semanal (US2-4, FR-008). 0 = domingo … 6 = sábado. Rangos 'HH:mm', [inicio, fin).

export type HorarioSemanal = Record<number, RangoHoras[]>;

/** '[09:00:00,12:00:00)' → { inicio: '09:00', fin: '12:00' } */
function rangoHorasDesdeTexto(texto: string): RangoHoras {
  const m = /^[[(]"?(\d{2}:\d{2})(?::\d{2})?"?,"?(\d{2}:\d{2})(?::\d{2})?"?[\])]$/.exec(texto.trim());
  if (!m) throw new Error(`Rango de horas no reconocido: ${texto}`);
  return { inicio: m[1]!, fin: m[2]! };
}

export async function leerHorario(): Promise<Resultado<HorarioSemanal>> {
  try {
    const { data, error } = await supabase.from('horario_semanal').select('dia_semana, rango');
    if (error) return fallo(error);
    const horario: HorarioSemanal = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    for (const fila of data ?? []) horario[fila.dia_semana as number]!.push(rangoHorasDesdeTexto(fila.rango as string));
    for (const dia of Object.keys(horario)) horario[Number(dia)]!.sort((a, b) => a.inicio.localeCompare(b.inicio));
    return { ok: true, datos: horario };
  } catch (e) {
    return fallo(e);
  }
}

/**
 * Reemplaza los rangos de un día (lista vacía = cerrado). Se valida antes de borrar para no
 * dejar el día vacío por un error; la exclusión de la base es la garantía final.
 */
export async function reemplazarDia(negocioId: string, dia: number, rangos: RangoHoras[]): Promise<Resultado<null>> {
  const formato = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (rangos.some((r) => !formato.test(r.inicio) || !(formato.test(r.fin) || r.fin === '24:00') || r.inicio >= r.fin)) {
    return { ok: false, codigo: 'DATOS_INVALIDOS' };
  }
  if (rangosSeCruzan(rangos)) return { ok: false, codigo: 'RANGOS_CRUZADOS' };
  try {
    const profesional = await supabase.from('profesionales').select('id').eq('negocio_id', negocioId).limit(1).single();
    if (profesional.error) return fallo(profesional.error);

    const borrado = await supabase.from('horario_semanal').delete().eq('negocio_id', negocioId).eq('dia_semana', dia);
    if (borrado.error) return fallo(borrado.error);
    if (rangos.length === 0) return { ok: true, datos: null };

    const { error } = await supabase.from('horario_semanal').insert(
      rangos.map((r) => ({
        negocio_id: negocioId,
        profesional_id: profesional.data.id as string,
        dia_semana: dia,
        rango: `[${r.inicio},${r.fin})`,
      })),
    );
    if (error?.code === '23P01') return { ok: false, codigo: 'RANGOS_CRUZADOS' };
    if (error) return fallo(error);
    return { ok: true, datos: null };
  } catch (e) {
    return fallo(e);
  }
}

// ---------------------------------------------------------------------------------------------
// Bloqueos de tiempo (US4, FR-009, FR-010). Rango [inicio, fin); día completo con rangoDiaCompleto.

export interface BloqueoPanel {
  id: string;
  inicio: Date;
  fin: Date;
  nota: string | null;
}

export const NOTA_MAXIMA = 80;

/** Bloqueos que aún no terminan, del más próximo al más lejano. */
export async function listarBloqueos(): Promise<Resultado<BloqueoPanel[]>> {
  try {
    const { data, error } = await supabase
      .from('bloqueos')
      .select('id, rango, nota')
      .overlaps('rango', `[${new Date().toISOString()},infinity)`)
      .order('rango');
    if (error) return fallo(error);
    return {
      ok: true,
      datos: (data ?? []).map((f) => ({
        id: f.id as string,
        ...rangoDesdeTexto(f.rango as string),
        nota: (f.nota as string | null) ?? null,
      })),
    };
  } catch (e) {
    return fallo(e);
  }
}

/**
 * Crea un bloqueo. Si se cruza con una cita activa, la base lo rechaza (0011) con el inicio de la
 * primera cita en conflicto, que llega en `detalle.hora` para el mensaje.
 */
export async function crearBloqueo(
  negocioId: string,
  b: { inicio: Date; fin: Date; nota?: string },
): Promise<Resultado<{ id: string }>> {
  const nota = b.nota?.trim() || null;
  if (!(b.inicio.getTime() < b.fin.getTime()) || (nota !== null && nota.length > NOTA_MAXIMA)) {
    return { ok: false, codigo: 'DATOS_INVALIDOS' };
  }
  try {
    const profesional = await supabase.from('profesionales').select('id').eq('negocio_id', negocioId).limit(1).single();
    if (profesional.error) return fallo(profesional.error);

    const { data, error } = await supabase
      .from('bloqueos')
      .insert({
        negocio_id: negocioId,
        profesional_id: profesional.data.id as string,
        rango: `[${b.inicio.toISOString()},${b.fin.toISOString()})`,
        nota,
      })
      .select('id')
      .single();
    if (error?.message === 'BLOQUEO_CON_CITAS') {
      const inicioCita = error.details ? new Date(error.details) : null;
      return inicioCita && !Number.isNaN(inicioCita.getTime())
        ? { ok: false, codigo: 'BLOQUEO_CON_CITAS', detalle: { hora: formatearHora(inicioCita) } }
        : { ok: false, codigo: 'BLOQUEO_CON_CITAS' };
    }
    if (error?.code === '23514') return { ok: false, codigo: 'DATOS_INVALIDOS' };
    if (error) return fallo(error);
    return { ok: true, datos: { id: data.id as string } };
  } catch (e) {
    return fallo(e);
  }
}

export async function eliminarBloqueo(id: string): Promise<Resultado<null>> {
  try {
    const { error } = await supabase.from('bloqueos').delete().eq('id', id);
    if (error) return fallo(error);
    return { ok: true, datos: null };
  } catch (e) {
    return fallo(e);
  }
}
