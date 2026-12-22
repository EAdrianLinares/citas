/** Negocio de la cuenta: crearlo, revisar enlaces y editar nombre y enlace (US2, FR-001 a FR-003). */
import { codigoDeError } from './errores';
import type { Resultado } from './resultado';
import { supabase } from './supabase';

export type MotivoNoDisponible = 'ENLACE_INVALIDO' | 'ENLACE_RESERVADO' | 'ENLACE_EN_USO';
export type Disponibilidad =
  | { disponible: true }
  | { disponible: false; motivo: MotivoNoDisponible; sugerencia?: string };

const fallo = (e: unknown) => ({ ok: false as const, codigo: codigoDeError(e) });

/** Se puede llamar sin sesión (registro). */
export async function enlaceDisponible(enlace: string): Promise<Resultado<Disponibilidad>> {
  try {
    const { data, error } = await supabase.rpc('enlace_disponible', { p_enlace: enlace });
    if (error) return fallo(error);
    return { ok: true, datos: data as Disponibilidad };
  } catch (e) {
    return fallo(e);
  }
}

/** Crea el negocio y su único profesional para la cuenta con sesión. */
export async function crearNegocio(nombre: string, enlace: string): Promise<Resultado<{ negocioId: string; enlace: string }>> {
  try {
    const { data, error } = await supabase.rpc('crear_negocio', { p_nombre: nombre, p_enlace: enlace });
    if (error) {
      const codigo = codigoDeError(error);
      if (codigo === 'ENLACE_EN_USO' && error.details) {
        return { ok: false, codigo, detalle: { sugerencia: error.details } };
      }
      return { ok: false, codigo };
    }
    const r = data as { negocio_id: string; enlace: string };
    return { ok: true, datos: { negocioId: r.negocio_id, enlace: r.enlace } };
  } catch (e) {
    return fallo(e);
  }
}

/**
 * Cambia nombre y enlace (update con RLS). El disparador rechaza enlaces reservados y UNIQUE los
 * repetidos; el enlace anterior deja de funcionar (FR-002).
 */
export async function actualizarNegocio(id: string, datos: { nombre: string; enlace: string }): Promise<Resultado<null>> {
  try {
    const { data, error } = await supabase
      .from('negocios')
      .update({ nombre: datos.nombre.trim(), enlace: datos.enlace })
      .eq('id', id)
      .select('id');
    if (error?.code === '23514') {
      return { ok: false, codigo: error.message.includes('enlace') ? 'ENLACE_INVALIDO' : 'DATOS_INVALIDOS' };
    }
    if (error) return fallo(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'DESCONOCIDO' };
    return { ok: true, datos: null };
  } catch (e) {
    return fallo(e);
  }
}
