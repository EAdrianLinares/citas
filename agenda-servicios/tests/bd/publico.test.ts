/**
 * T030: funciones públicas de lectura (contracts/rpc.md): negocio_publico y disponibilidad_publica.
 * Se llaman como visitante sin cuenta (rol anon). Nunca devuelven nombres ni teléfonos de clientes.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  cerrarBd,
  clienteAnonimo,
  crearNegocioDePrueba,
  crearServicio,
  crearUsuario,
  bd,
  diaHabilFuturo,
  DIAS_RESERVA,
  domingoEnVentana,
  fechaBogota,
  insertarBloqueo,
  insertarCita,
  instante,
  reiniciarDatos,
  type NegocioDePrueba,
} from './ayudantes';

type RangoIso = { inicio: string; fin: string };
interface Disponibilidad {
  fecha: string;
  ahora: string;
  rangos_atencion: RangoIso[];
  bloqueos: RangoIso[];
  ocupados: RangoIso[];
}

/** Rangos ISO → pares de milisegundos, para comparar sin depender del formato del desfase. */
const ms = (rangos: RangoIso[]) =>
  rangos.map((r) => [new Date(r.inicio).getTime(), new Date(r.fin).getTime()]);
const par = (inicio: string, fin: string) => [new Date(inicio).getTime(), new Date(fin).getTime()];

let n: NegocioDePrueba;
let anon: SupabaseClient;
const dia = diaHabilFuturo(2);
const otroDia = diaHabilFuturo(4) === dia ? diaHabilFuturo(5) : diaHabilFuturo(4);

beforeAll(async () => {
  await reiniciarDatos();
  n = await crearNegocioDePrueba('publico');
  await crearServicio(n, { nombre: 'Barba', duracionMin: 30, precioCop: 20000 });
  await crearServicio(n, { nombre: 'Tinte', duracionMin: 90, activo: false });
  anon = clienteAnonimo();
});

afterAll(async () => {
  await reiniciarDatos();
  await cerrarBd();
});

describe('negocio_publico', () => {
  it('devuelve nombre, enlace, si tiene horario y solo los servicios activos ordenados por nombre', async () => {
    const { data, error } = await anon.rpc('negocio_publico', { p_enlace: n.enlace });
    expect(error).toBeNull();
    expect(data).toEqual({
      nombre: 'Negocio publico',
      enlace: n.enlace,
      tiene_horario: true,
      servicios: [
        { id: expect.any(String), nombre: 'Barba', precio_cop: 20000, duracion_min: 30 },
        { id: n.servicioId, nombre: 'Corte clásico', precio_cop: 30000, duracion_min: 30 },
      ],
    });
  });

  it('un negocio sin horario ni servicios responde tiene_horario falso y lista vacía (US2-5)', async () => {
    const { id } = await crearUsuario('publico-vacio');
    await bd().query(
      `with neg as (
         insert into public.negocios (dueno_id, nombre, enlace)
         values ($1, 'Negocio vacío', 'negocio-publico-vacio') returning id
       )
       insert into public.profesionales (negocio_id, nombre) select id, 'Negocio vacío' from neg`,
      [id],
    );
    const { data, error } = await anon.rpc('negocio_publico', { p_enlace: 'negocio-publico-vacio' });
    expect(error).toBeNull();
    expect(data).toMatchObject({ tiene_horario: false, servicios: [] });
  });

  it('un enlace que no existe responde NEGOCIO_NO_EXISTE', async () => {
    const { error } = await anon.rpc('negocio_publico', { p_enlace: 'no-existe-este-negocio' });
    expect(error?.message).toBe('NEGOCIO_NO_EXISTE');
  });
});

describe('disponibilidad_publica', () => {
  beforeAll(async () => {
    await insertarCita(n, { inicio: instante(dia, '10:00') });
    await insertarCita(n, { inicio: instante(dia, '15:00'), duracionMin: 30, estado: 'atendida', whatsapp: '573009999999' });
    await insertarCita(n, { inicio: instante(dia, '11:00'), estado: 'cancelada' });
    await insertarCita(n, { inicio: instante(otroDia, '10:00') });
    await insertarBloqueo(n, instante(dia, '16:00'), instante(dia, '17:00'));
    await insertarBloqueo(n, instante(otroDia, '16:00'), instante(otroDia, '17:00'));
  });

  async function consultar(fecha: string) {
    return anon.rpc('disponibilidad_publica', { p_enlace: n.enlace, p_fecha: fecha });
  }

  it('devuelve los rangos de atención del día en hora de Colombia', async () => {
    const { data, error } = await consultar(dia);
    expect(error).toBeNull();
    const d = data as Disponibilidad;
    expect(d.fecha).toBe(dia);
    expect(ms(d.rangos_atencion)).toEqual([
      par(instante(dia, '09:00'), instante(dia, '12:00')),
      par(instante(dia, '14:00'), instante(dia, '19:00')),
    ]);
  });

  it('incluye los bloqueos y las citas no canceladas de ese día, y nada de otros días', async () => {
    const d = (await consultar(dia)).data as Disponibilidad;
    expect(ms(d.bloqueos)).toEqual([par(instante(dia, '16:00'), instante(dia, '17:00'))]);
    expect(ms(d.ocupados)).toEqual([
      par(instante(dia, '10:00'), instante(dia, '10:30')),
      par(instante(dia, '15:00'), instante(dia, '15:30')),
    ]);
  });

  it('no expone nombres ni teléfonos de clientes', async () => {
    const { data } = await consultar(dia);
    const texto = JSON.stringify(data);
    expect(texto).not.toContain('Cliente de prueba');
    expect(texto).not.toContain('57300');
    for (const r of (data as Disponibilidad).ocupados) expect(Object.keys(r).sort()).toEqual(['fin', 'inicio']);
  });

  it.skipIf(domingoEnVentana() === null)('un domingo (cerrado) no tiene rangos de atención (US2-4)', async () => {
    const d = (await consultar(domingoEnVentana()!)).data as Disponibilidad;
    expect(d.rangos_atencion).toEqual([]);
  });

  it('entrega la hora actual del servidor', async () => {
    const d = (await consultar(dia)).data as Disponibilidad;
    expect(Math.abs(new Date(d.ahora).getTime() - Date.now())).toBeLessThan(2 * 60 * 1000);
  });

  it(`acepta hoy y hoy + ${DIAS_RESERVA} días (FR-015)`, async () => {
    expect((await consultar(fechaBogota(0))).error).toBeNull();
    expect((await consultar(fechaBogota(DIAS_RESERVA))).error).toBeNull();
  });

  it(`rechaza ayer y hoy + ${DIAS_RESERVA + 1} días con FECHA_FUERA_DE_RANGO`, async () => {
    expect((await consultar(fechaBogota(-1))).error?.message).toBe('FECHA_FUERA_DE_RANGO');
    expect((await consultar(fechaBogota(DIAS_RESERVA + 1))).error?.message).toBe('FECHA_FUERA_DE_RANGO');
  });

  it('un enlace que no existe responde NEGOCIO_NO_EXISTE', async () => {
    const { error } = await anon.rpc('disponibilidad_publica', { p_enlace: 'no-existe-este-negocio', p_fecha: dia });
    expect(error?.message).toBe('NEGOCIO_NO_EXISTE');
  });
});
