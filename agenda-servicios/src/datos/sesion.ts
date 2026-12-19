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
