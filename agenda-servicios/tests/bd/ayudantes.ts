/**
 * Ayudantes para pruebas contra el proyecto de Supabase EN LA NUBE (sin Docker).
 *
 * Seguridad: las pruebas solo crean usuarios con correo @test.local y solo borran esos usuarios;
 * al borrarlos se borran en cascada sus negocios, servicios, horarios, bloqueos y citas.
 * Nunca se vacían tablas completas, así que los datos reales no se tocan.
 */
import pg from 'pg';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const CLAVE_PRUEBA = 'clave-de-prueba-123';
export const DOMINIO_PRUEBA = '@test.local';

function variable(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(`Falta ${nombre} en .env.local o .env.test.local (ver .env.example).`);
  }
  return valor;
}

const urlApi = variable('VITE_SUPABASE_URL');
const llaveAnon = variable('VITE_SUPABASE_ANON_KEY');
const urlBd = variable('SUPABASE_TEST_DB_URL');

// La conexión directa debe ser del mismo proyecto que la API, para no probar contra otro.
const refProyecto = new URL(urlApi).hostname.split('.')[0]!;
if (!urlBd.includes(refProyecto)) {
  throw new Error('SUPABASE_TEST_DB_URL no corresponde al proyecto de VITE_SUPABASE_URL.');
}

let pool: pg.Pool | undefined;

/** Conexión directa como postgres (salta RLS). Solo para preparar datos y revisar el catálogo. */
export function bd(): pg.Pool {
  pool ??= new pg.Pool({
    connectionString: urlBd,
    max: 4,
    ssl: { rejectUnauthorized: false },
  });
  return pool;
}

export async function cerrarBd(): Promise<void> {
  await pool?.end();
  pool = undefined;
}

/** Cliente como visitante sin cuenta (rol anon). */
export function clienteAnonimo(): SupabaseClient {
  return createClient(urlApi, llaveAnon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Borra solo los usuarios de prueba (@test.local) y, en cascada, todo lo que crearon.
 * No toca datos de negocios reales.
 */
export async function reiniciarDatos(): Promise<void> {
  await bd().query(`delete from auth.users where email like $1`, [`%${DOMINIO_PRUEBA}`]);
}

/** Crea un usuario de Auth confirmado y devuelve su id. */
export async function crearUsuario(alias: string): Promise<{ id: string; email: string }> {
  const email = `${alias.toLowerCase()}${DOMINIO_PRUEBA}`;
  const { rows } = await bd().query<{ id: string }>(
    `insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change)
     values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated',
        'authenticated', $1, extensions.crypt($2, extensions.gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '')
     returning id`,
    [email, CLAVE_PRUEBA],
  );
  const id = rows[0]!.id;
  await bd().query(
    `insert into auth.identities (id, user_id, provider_id, identity_data, provider,
        last_sign_in_at, created_at, updated_at)
     values (gen_random_uuid(), $1::uuid, $1::text, jsonb_build_object('sub', $1::text, 'email', $2::text),
        'email', now(), now(), now())`,
    [id, email],
  );
  return { id, email };
}

/** Cliente con sesión iniciada como el usuario dado (rol authenticated). */
export async function clienteConSesion(email: string): Promise<SupabaseClient> {
  const cliente = clienteAnonimo();
  const { error } = await cliente.auth.signInWithPassword({ email, password: CLAVE_PRUEBA });
  if (error) throw new Error(`No se pudo iniciar sesión como ${email}: ${error.message}`);
  return cliente;
}

export interface NegocioDePrueba {
  usuarioId: string;
  email: string;
  negocioId: string;
  profesionalId: string;
  servicioId: string;
  enlace: string;
}

/**
 * Crea usuario + negocio + profesional + servicio de 30 min ($30.000) + horario de lunes a
 * sábado 9:00–12:00 y 14:00–19:00, directamente en la base.
 */
export async function crearNegocioDePrueba(alias: string): Promise<NegocioDePrueba> {
  const { id: usuarioId, email } = await crearUsuario(alias);
  const enlace = `negocio-${alias}`;
  const negocio = await bd().query<{ id: string }>(
    `insert into public.negocios (dueno_id, nombre, enlace) values ($1, $2, $3) returning id`,
    [usuarioId, `Negocio ${alias}`, enlace],
  );
  const negocioId = negocio.rows[0]!.id;
  const profesional = await bd().query<{ id: string }>(
    `insert into public.profesionales (negocio_id, nombre) values ($1, $2) returning id`,
    [negocioId, `Negocio ${alias}`],
  );
  const profesionalId = profesional.rows[0]!.id;
  const servicio = await bd().query<{ id: string }>(
    `insert into public.servicios (negocio_id, nombre, precio_cop, duracion_min)
     values ($1, 'Corte clásico', 30000, 30) returning id`,
    [negocioId],
  );
  await bd().query(
    `insert into public.horario_semanal (negocio_id, profesional_id, dia_semana, rango)
     select $1, $2, d, r::public.timerange
     from generate_series(1, 6) as d, unnest(array['[09:00,12:00)', '[14:00,19:00)']) as r`,
    [negocioId, profesionalId],
  );
  return { usuarioId, email, negocioId, profesionalId, servicioId: servicio.rows[0]!.id, enlace };
}

export interface DatosCita {
  inicio: string; // ISO con desfase, ej. '2030-01-07T10:00:00-05:00'
  duracionMin?: number;
  estado?: 'reservada' | 'atendida' | 'no_llego' | 'cancelada';
  whatsapp?: string;
}

/** Inserta una cita directamente (salta RLS y validaciones de crear_reserva). */
export async function insertarCita(n: NegocioDePrueba, datos: DatosCita): Promise<string> {
  const duracion = datos.duracionMin ?? 30;
  const { rows } = await bd().query<{ id: string }>(
    `insert into public.citas (negocio_id, profesional_id, servicio_id, servicio_nombre, rango,
        duracion_min, precio_cop, cliente_nombre, cliente_whatsapp, privacidad_aceptada_en,
        estado, solicitud_id)
     values ($1, $2, $3, 'Corte clásico',
        tstzrange($4::timestamptz, $4::timestamptz + make_interval(mins => $5), '[)'),
        $5, 30000, 'Cliente de prueba', $6, now(), $7::public.estado_cita, gen_random_uuid())
     returning id`,
    [
      n.negocioId,
      n.profesionalId,
      n.servicioId,
      datos.inicio,
      duracion,
      datos.whatsapp ?? '573001234567',
      datos.estado ?? 'reservada',
    ],
  );
  return rows[0]!.id;
}

/** Ejecuta la promesa y devuelve el código SQLSTATE del error (o null si no falló). */
export async function codigoDeError(promesa: Promise<unknown>): Promise<string | null> {
  try {
    await promesa;
    return null;
  } catch (e) {
    return (e as { code?: string }).code ?? 'SIN_CODIGO';
  }
}

/** Ejecuta la promesa y devuelve el mensaje del error (o null si no falló). */
export async function mensajeDeError(promesa: Promise<unknown>): Promise<string | null> {
  try {
    await promesa;
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}
