/**
 * Datos del panel del profesional (contracts/rpc.md, "Operaciones directas sobre tablas").
 * RLS garantiza que solo ve y cambia lo de su negocio. Nunca lanzan: devuelven Resultado.
 */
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
