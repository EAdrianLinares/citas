/**
 * T009: cada negocio ve y modifica solo lo suyo; el visitante anónimo no toca tablas;
 * ninguna función se puede ejecutar fuera de lo permitido (FR-004, Principio III).
 * Referencias: data-model.md (Permisos) y contracts/rpc.md (Quién puede ejecutar cada función).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  bd,
  cerrarBd,
  clienteAnonimo,
  clienteConSesion,
  crearNegocioDePrueba,
  insertarCita,
  reiniciarDatos,
  type NegocioDePrueba,
} from './ayudantes';

/** Copia de la tabla "Quién puede ejecutar cada función" de contracts/rpc.md. */
const FUNCIONES_PERMITIDAS = {
  anon: ['negocio_publico', 'disponibilidad_publica', 'crear_reserva', 'enlace_disponible'],
  authenticated: [
    'negocio_publico',
    'disponibilidad_publica',
    'crear_reserva',
    'enlace_disponible',
    'crear_negocio',
    'borrar_datos_cliente',
  ],
} as const;

const TABLAS = [
  'negocios',
  'profesionales',
  'servicios',
  'horario_semanal',
  'bloqueos',
  'citas',
  'enlaces_reservados',
];

let a: NegocioDePrueba;
let b: NegocioDePrueba;
let clienteA: SupabaseClient;
let clienteB: SupabaseClient;
let citaA: string;

beforeAll(async () => {
  await reiniciarDatos();
  a = await crearNegocioDePrueba('rls-a');
  b = await crearNegocioDePrueba('rls-b');
  citaA = await insertarCita(a, { inicio: '2030-01-07T10:00:00-05:00' });
  await bd().query(
    `insert into public.bloqueos (negocio_id, profesional_id, rango)
     values ($1, $2, tstzrange('2030-01-08T13:00:00-05:00', '2030-01-08T14:00:00-05:00', '[)'))`,
    [a.negocioId, a.profesionalId],
  );
  clienteA = await clienteConSesion(a.email);
  clienteB = await clienteConSesion(b.email);
});

afterAll(async () => {
  await reiniciarDatos();
  await cerrarBd();
});

describe('aislamiento entre negocios', () => {
  it.each(TABLAS.filter((t) => t !== 'enlaces_reservados'))(
    'el negocio B no ve filas del negocio A en %s',
    async (tabla) => {
      const { data, error } = await clienteB.from(tabla).select('*');
      expect(error).toBeNull();
      const columna = tabla === 'negocios' ? 'id' : 'negocio_id';
      expect((data ?? []).some((fila) => fila[columna] === a.negocioId)).toBe(false);
    },
  );

  it('el negocio A sí ve sus propios datos', async () => {
    const { data } = await clienteA.from('citas').select('id');
    expect(data?.map((c) => c.id)).toEqual([citaA]);
  });

  it('el negocio B no puede modificar servicios del negocio A', async () => {
    const { data } = await clienteB
      .from('servicios')
      .update({ precio_cop: 1 })
      .eq('id', a.servicioId)
      .select();
    expect(data ?? []).toEqual([]);
    const { rows } = await bd().query('select precio_cop from public.servicios where id = $1', [
      a.servicioId,
    ]);
    expect(rows[0].precio_cop).toBe(30000);
  });

  it('el negocio B no puede cambiar el estado de una cita del negocio A', async () => {
    const { data } = await clienteB
      .from('citas')
      .update({ estado: 'cancelada' })
      .eq('id', citaA)
      .select();
    expect(data ?? []).toEqual([]);
  });

  it('el negocio B no puede crear servicios a nombre del negocio A', async () => {
    const { error } = await clienteB
      .from('servicios')
      .insert({ negocio_id: a.negocioId, nombre: 'Intruso', precio_cop: 1, duracion_min: 30 });
    expect(error?.code).toBe('42501');
  });
});

describe('permisos del profesional sobre citas y negocio', () => {
  it('puede cambiar el estado de su cita', async () => {
    const { data, error } = await clienteA
      .from('citas')
      .update({ estado: 'atendida' })
      .eq('id', citaA)
      .select('estado');
    expect(error).toBeNull();
    expect(data).toEqual([{ estado: 'atendida' }]);
  });

  it('no puede cambiar los datos del cliente ni el precio', async () => {
    for (const cambio of [{ cliente_nombre: 'Otro' }, { precio_cop: 1 }]) {
      const { error } = await clienteA.from('citas').update(cambio).eq('id', citaA);
      expect(error?.code, JSON.stringify(cambio)).toBe('42501');
    }
  });

  it('no puede crear citas directamente', async () => {
    const { error } = await clienteA.from('citas').insert({
      negocio_id: a.negocioId,
      profesional_id: a.profesionalId,
      servicio_id: a.servicioId,
      servicio_nombre: 'Corte clásico',
      rango: '[2030-01-07 15:00-05,2030-01-07 15:30-05)',
      duracion_min: 30,
      precio_cop: 30000,
      cliente_nombre: 'X',
      cliente_whatsapp: '573001234567',
      privacidad_aceptada_en: new Date().toISOString(),
      solicitud_id: crypto.randomUUID(),
    });
    expect(error?.code).toBe('42501');
  });

  it('puede editar el nombre de su negocio pero no su dueño', async () => {
    const nombre = await clienteA
      .from('negocios')
      .update({ nombre: 'Nuevo nombre' })
      .eq('id', a.negocioId)
      .select('nombre');
    expect(nombre.data).toEqual([{ nombre: 'Nuevo nombre' }]);
    const dueno = await clienteA.from('negocios').update({ dueno_id: b.usuarioId }).eq('id', a.negocioId);
    expect(dueno.error?.code).toBe('42501');
  });

  it('no puede leer la lista de enlaces reservados', async () => {
    const { error } = await clienteA.from('enlaces_reservados').select('*');
    expect(error?.code).toBe('42501');
  });
});

describe('visitante anónimo', () => {
  it.each(TABLAS)('no puede leer %s', async (tabla) => {
    const { error } = await clienteAnonimo().from(tabla).select('*');
    expect(error?.code).toBe('42501');
  });

  it('no tiene ningún permiso sobre tablas del esquema public (catálogo)', async () => {
    const { rows } = await bd().query<{ tabla: string }>(
      `select c.relname as tabla
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'p')
         and has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')`,
    );
    expect(rows.map((r) => r.tabla)).toEqual([]);
  });
});

describe('permisos de ejecución de funciones (contracts/rpc.md)', () => {
  it.each(['anon', 'authenticated'] as const)(
    '%s solo puede ejecutar las funciones permitidas',
    async (rol) => {
      // Excepción documentada en contracts/rpc.md: los constructores de tipos de rango propios
      // (timerange, timemultirange) los crea supabase_admin con EXECUTE para todos; solo arman
      // valores y no tocan datos.
      const { rows } = await bd().query<{ nombre: string }>(
        `select distinct p.proname as nombre
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and has_function_privilege($1, p.oid, 'EXECUTE')
           and not exists (
             select 1 from pg_type t
             where t.typnamespace = n.oid and t.typtype in ('r', 'm') and t.typname = p.proname
           )
         order by 1`,
        [rol],
      );
      const noPermitidas = rows
        .map((r) => r.nombre)
        .filter((nombre) => !(FUNCIONES_PERMITIDAS[rol] as readonly string[]).includes(nombre));
      expect(noPermitidas).toEqual([]);
    },
  );
});
