/** Sesión del profesional (Supabase Auth con correo y contraseña) y su negocio. */
import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { codigoDeError } from './errores';
import type { Resultado } from './resultado';
import { supabase } from './supabase';

export interface NegocioDelUsuario {
  id: string;
  nombre: string;
  enlace: string;
}

export async function iniciarSesion(correo: string, clave: string): Promise<Resultado<null>> {
  try {
    const { error } = await supabase.auth.signInWithPassword({ email: correo.trim(), password: clave });
    if (!error) return { ok: true, datos: null };
    if (error.code === 'invalid_credentials' || /invalid login credentials/i.test(error.message)) {
      return { ok: false, codigo: 'CREDENCIALES_INVALIDAS' };
    }
    return { ok: false, codigo: codigoDeError(error) };
  } catch (e) {
    return { ok: false, codigo: codigoDeError(e) };
  }
}

export async function cerrarSesion(): Promise<void> {
  await supabase.auth.signOut();
}

/** Negocio de la cuenta con sesión, o null si todavía no creó uno (fase 7). */
export async function negocioDelUsuario(): Promise<Resultado<NegocioDelUsuario | null>> {
  try {
    const { data, error } = await supabase.from('negocios').select('id, nombre, enlace').maybeSingle();
    if (error) return { ok: false, codigo: codigoDeError(error) };
    return { ok: true, datos: data };
  } catch (e) {
    return { ok: false, codigo: codigoDeError(e) };
  }
}

/** Sesión actual; `undefined` mientras se revisa. Se actualiza al entrar o salir. */
export function useSesion(): Session | null | undefined {
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data } = supabase.auth.onAuthStateChange((_evento, nueva) => setSesion(nueva));
    return () => data.subscription.unsubscribe();
  }, []);
  return sesion;
}

/**
 * Crea la cuenta (FR-001). Con "Confirm email" desactivado (research.md R11b) la sesión queda
 * abierta de inmediato; si está activado, `sesionAbierta` es false y hay que confirmar el correo.
 */
export async function registrarCuenta(correo: string, clave: string): Promise<Resultado<{ sesionAbierta: boolean }>> {
  try {
    const { data, error } = await supabase.auth.signUp({
      email: correo.trim(),
      password: clave,
      // Si "Confirm email" está activo, el enlace del correo vuelve a esta misma dirección.
      options: { emailRedirectTo: `${window.location.origin}/panel` },
    });
    if (error) {
      if (error.code === 'user_already_exists' || /already registered/i.test(error.message)) {
        return { ok: false, codigo: 'CUENTA_YA_EXISTE' };
      }
      if (error.code === 'weak_password') return { ok: false, codigo: 'CLAVE_DEBIL' };
      return { ok: false, codigo: codigoDeError(error) };
    }
    return { ok: true, datos: { sesionAbierta: data.session !== null } };
  } catch (e) {
    return { ok: false, codigo: codigoDeError(e) };
  }
}

/** Envía el correo para fijar una contraseña nueva; el enlace vuelve a /recuperar. */
export async function pedirRecuperacion(correo: string): Promise<Resultado<null>> {
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(correo.trim(), {
      redirectTo: `${window.location.origin}/recuperar`,
    });
    if (error) return { ok: false, codigo: codigoDeError(error) };
    return { ok: true, datos: null };
  } catch (e) {
    return { ok: false, codigo: codigoDeError(e) };
  }
}

/** Fija la contraseña nueva de la sesión abierta por el enlace de recuperación. */
export async function cambiarClave(clave: string): Promise<Resultado<null>> {
  try {
    const { error } = await supabase.auth.updateUser({ password: clave });
    if (error) {
      if (error.code === 'weak_password') return { ok: false, codigo: 'CLAVE_DEBIL' };
      return { ok: false, codigo: codigoDeError(error) };
    }
    return { ok: true, datos: null };
  } catch (e) {
    return { ok: false, codigo: codigoDeError(e) };
  }
}

/** true cuando la página se abrió desde el enlace de recuperación del correo. */
export function useRecuperacionActiva(): boolean {
  const [activa, setActiva] = useState(
    () => typeof window !== 'undefined' && /type=recovery/.test(window.location.hash),
  );
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'PASSWORD_RECOVERY') setActiva(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return activa;
}
