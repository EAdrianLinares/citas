/**
 * T031: crear_reserva valida todo de nuevo en la base (contracts/rpc.md), aunque la pantalla falle.
 * Casos 3, 4, 6 y 9 de US1 (FR-012 a FR-014, FR-018 a FR-023, FR-031).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  bd,
  cerrarBd,
  clienteAnonimo,
  crearNegocioDePrueba,
  crearServicio,
  diaHabilFuturo,
  DIAS_RESERVA,
  domingoEnVentana,
  fechaBogota,
  insertarBloqueo,
  insertarCita,
  instante,
  reiniciarDatos,
  reservar,
  type NegocioDePrueba,
} from './ayudantes';

let anon: SupabaseClient;
const dia = diaHabilFuturo(2);

async function citasDe(n: NegocioDePrueba) {
  const { rows } = await bd().query<{
    id: string;
    cliente_nombre: string;
    cliente_whatsapp: string;
    precio_cop: number;
    duracion_min: number;
    servicio_nombre: string;
    privacidad_aceptada_en: Date | null;
    estado: string;
  }>(`select * from public.citas where negocio_id = $1 order by lower(rango)`, [n.negocioId]);
  return rows;
}

beforeAll(async () => {
  await reiniciarDatos();
  anon = clienteAnonimo();
});

afterAll(async () => {
  await reiniciarDatos();
  await cerrarBd();
});

describe('crear_reserva: reserva válida', () => {
  let n: NegocioDePrueba;
  beforeAll(async () => {
    n = await crearNegocioDePrueba('reserva-ok');
  });

  it('guarda la cita y devuelve sus datos', async () => {
    const { data, error } = await reservar(anon, n, {
      inicio: instante(dia, '10:00'),
      nombre: '  Juan Pérez  ',
      whatsapp: '+57 300 123 4567',
    });
    expect(error).toBeNull();
    expect(data).toMatchObject({
      cita_id: expect.any(String),
      negocio: 'Negocio reserva-ok',
      servicio: 'Corte clásico',
      precio_cop: 30000,
    });
    expect(new Date(data.inicio).getTime()).toBe(new Date(instante(dia, '10:00')).getTime());
    expect(new Date(data.fin).getTime()).toBe(new Date(instante(dia, '10:30')).getTime());
  });

  it('copia precio, duración y nombre del servicio, normaliza el WhatsApp y guarda la aceptación (FR-023)', async () => {
    const [cita] = await citasDe(n);
    expect(cita).toMatchObject({
      cliente_nombre: 'Juan Pérez',
      cliente_whatsapp: '573001234567',
      precio_cop: 30000,
      duracion_min: 30,
      servicio_nombre: 'Corte clásico',
      estado: 'reservada',
    });
    expect(cita!.privacidad_aceptada_en).not.toBeNull();
  });

  it('el precio guardado no cambia si después cambia el del servicio', async () => {
    await bd().query(`update public.servicios set precio_cop = 35000 where id = $1`, [n.servicioId]);
    const [cita] = await citasDe(n);
    expect(cita!.precio_cop).toBe(30000);
  });

  it('un reintento con el mismo solicitud_id devuelve la misma cita sin duplicarla', async () => {
    const solicitudId = crypto.randomUUID();
    const primera = await reservar(anon, n, { inicio: instante(dia, '14:00'), solicitudId, whatsapp: '3110000001' });
    const segunda = await reservar(anon, n, { inicio: instante(dia, '14:00'), solicitudId, whatsapp: '3110000001' });
    expect(primera.error).toBeNull();
    expect(segunda.error).toBeNull();
    expect(segunda.data.cita_id).toBe(primera.data.cita_id);
    const { rows } = await bd().query(`select 1 from public.citas where solicitud_id = $1`, [solicitudId]);
    expect(rows).toHaveLength(1);
  });

  it(`se puede reservar hoy + ${DIAS_RESERVA} días (FR-015)`, async () => {
    const { error } = await reservar(anon, n, { inicio: instante(fechaBogota(DIAS_RESERVA), '10:00'), whatsapp: '3110000002' });
    // Si ese día es domingo la respuesta es FUERA_DE_HORARIO; lo que importa es que la fecha se acepta.
    expect(error?.message).not.toBe('FECHA_FUERA_DE_RANGO');
  });
});

describe('crear_reserva: códigos de error', () => {
  let n: NegocioDePrueba;
  let otro: NegocioDePrueba;
  let servicio60: string;
  let inactivo: string;

  beforeAll(async () => {
    n = await crearNegocioDePrueba('reserva-err');
    otro = await crearNegocioDePrueba('reserva-otro');
    servicio60 = await crearServicio(n, { nombre: 'Corte y barba', duracionMin: 60 });
    inactivo = await crearServicio(n, { nombre: 'Tinte', duracionMin: 30, activo: false });
    await insertarBloqueo(n, instante(dia, '10:00'), instante(dia, '11:00'));
    await insertarCita(n, { inicio: instante(dia, '15:00'), whatsapp: '573209999999' });
  });

  async function error(datos: Parameters<typeof reservar>[2]) {
    const r = await reservar(anon, n, datos);
    return r.error?.message ?? null;
  }

  it('NEGOCIO_NO_EXISTE', async () => {
    expect(await error({ inicio: instante(dia, '09:00'), enlace: 'no-existe-este-negocio' })).toBe('NEGOCIO_NO_EXISTE');
  });

  it('SERVICIO_NO_DISPONIBLE: servicio inexistente, inactivo o de otro negocio', async () => {
    expect(await error({ inicio: instante(dia, '09:00'), servicioId: crypto.randomUUID() })).toBe('SERVICIO_NO_DISPONIBLE');
    expect(await error({ inicio: instante(dia, '09:00'), servicioId: inactivo })).toBe('SERVICIO_NO_DISPONIBLE');
    expect(await error({ inicio: instante(dia, '09:00'), servicioId: otro.servicioId })).toBe('SERVICIO_NO_DISPONIBLE');
  });

  it('DATOS_INVALIDOS: nombre vacío, nombre muy largo o WhatsApp inválido (US1-8)', async () => {
    expect(await error({ inicio: instante(dia, '09:00'), nombre: '   ' })).toBe('DATOS_INVALIDOS');
    expect(await error({ inicio: instante(dia, '09:00'), nombre: 'a'.repeat(81) })).toBe('DATOS_INVALIDOS');
    expect(await error({ inicio: instante(dia, '09:00'), whatsapp: '12345' })).toBe('DATOS_INVALIDOS');
    expect(await error({ inicio: instante(dia, '09:00'), whatsapp: '6011234567' })).toBe('DATOS_INVALIDOS');
  });

  it('PRIVACIDAD_NO_ACEPTADA (US1-8)', async () => {
    expect(await error({ inicio: instante(dia, '09:00'), aceptaPrivacidad: false })).toBe('PRIVACIDAD_NO_ACEPTADA');
  });

  it('HORA_PASADA: una hora que ya pasó (caso 6)', async () => {
    expect(await error({ inicio: instante(fechaBogota(-1), '10:00') })).toBe('HORA_PASADA');
  });

  it(`FECHA_FUERA_DE_RANGO: más de ${DIAS_RESERVA} días adelante`, async () => {
    expect(await error({ inicio: instante(fechaBogota(DIAS_RESERVA + 1), '10:00') })).toBe('FECHA_FUERA_DE_RANGO');
  });

  it('FUERA_DE_HORARIO: 11:30 con servicio de 60 min no cabe antes de las 12 (caso 3)', async () => {
    expect(await error({ inicio: instante(dia, '11:30'), servicioId: servicio60 })).toBe('FUERA_DE_HORARIO');
  });

  it('FUERA_DE_HORARIO: hora fuera de la cuadrícula de 30 min, en la pausa del mediodía o en domingo', async () => {
    expect(await error({ inicio: instante(dia, '09:15') })).toBe('FUERA_DE_HORARIO');
    expect(await error({ inicio: instante(dia, '12:30') })).toBe('FUERA_DE_HORARIO');
    expect(await error({ inicio: instante(dia, '08:30') })).toBe('FUERA_DE_HORARIO');
    expect(await error({ inicio: instante(dia, '19:00') })).toBe('FUERA_DE_HORARIO');
  });

  it.skipIf(domingoEnVentana() === null)('FUERA_DE_HORARIO: un domingo (cerrado)', async () => {
    expect(await error({ inicio: instante(domingoEnVentana()!, '10:00') })).toBe('FUERA_DE_HORARIO');
  });

  it('HORA_NO_DISPONIBLE: dentro de un bloqueo o cruzándolo en parte (caso 4)', async () => {
    expect(await error({ inicio: instante(dia, '10:30') })).toBe('HORA_NO_DISPONIBLE');
    expect(await error({ inicio: instante(dia, '09:30'), servicioId: servicio60 })).toBe('HORA_NO_DISPONIBLE');
  });

  it('HORA_NO_DISPONIBLE: la hora ya la tiene otra cita, también con cruce parcial', async () => {
    expect(await error({ inicio: instante(dia, '15:00') })).toBe('HORA_NO_DISPONIBLE');
    expect(await error({ inicio: instante(dia, '14:30'), servicioId: servicio60 })).toBe('HORA_NO_DISPONIBLE');
  });

  it('ningún intento fallido guardó citas', async () => {
    expect(await citasDe(n)).toHaveLength(1);
  });
});

describe('crear_reserva: límite de 2 citas pendientes por WhatsApp (US1-9, FR-031)', () => {
  let n: NegocioDePrueba;
  beforeAll(async () => {
    n = await crearNegocioDePrueba('reserva-limite');
  });

  it('las citas canceladas, atendidas o pasadas no cuentan', async () => {
    await insertarCita(n, { inicio: instante(dia, '17:00'), estado: 'cancelada' });
    await insertarCita(n, { inicio: instante(dia, '17:30'), estado: 'atendida' });
    await insertarCita(n, { inicio: instante(fechaBogota(-3), '10:00') });
    const r = await reservar(anon, n, { inicio: instante(dia, '09:00'), whatsapp: '300 123 4567' });
    expect(r.error).toBeNull();
  });

  it('acepta la segunda y rechaza la tercera aunque el número esté escrito distinto', async () => {
    const segunda = await reservar(anon, n, { inicio: instante(dia, '09:30'), whatsapp: '+57 3001234567' });
    expect(segunda.error).toBeNull();
    const tercera = await reservar(anon, n, { inicio: instante(dia, '10:00'), whatsapp: '573001234567' });
    expect(tercera.error?.message).toBe('LIMITE_CITAS');
  });

  it('otro número sí puede reservar', async () => {
    const r = await reservar(anon, n, { inicio: instante(dia, '10:00'), whatsapp: '3157654321' });
    expect(r.error).toBeNull();
  });

  it('el límite es por negocio: el mismo número puede reservar en otro negocio', async () => {
    const otro = await crearNegocioDePrueba('reserva-limite-2');
    const r = await reservar(anon, otro, { inicio: instante(dia, '10:00'), whatsapp: '3001234567' });
    expect(r.error).toBeNull();
  });
});
