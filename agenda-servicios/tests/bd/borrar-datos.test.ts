/**
 * T045: "Borrar datos del cliente" a pedido del cliente (US3-6, FR-033, Ley 1581).
 * Anonimiza todas las citas de ese WhatsApp en el negocio y cancela sus citas futuras reservadas.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CLAVE_PRUEBA,
  bd,
  cerrarBd,
  clienteAnonimo,
  crearNegocioDePrueba,
  diaHabilFuturo,
  fechaBogota,
  insertarCita,
  instante,
  reiniciarDatos,
  reservar,
  type NegocioDePrueba,
} from './ayudantes';
import { cerrarSesion, iniciarSesion } from '../../src/datos/sesion';
import { agendaDelDia, borrarDatosCliente } from '../../src/datos/panel';

const WHATSAPP = '573001112233';
const OTRO_WHATSAPP = '573004445566';
const dia = diaHabilFuturo(2);
const ayer = fechaBogota(-1);

let n: NegocioDePrueba;
let otroNegocio: NegocioDePrueba;
const ids: Record<string, string> = {};

async function cita(id: string) {
  const { rows } = await bd().query<{
    cliente_nombre: string | null;
    cliente_whatsapp: string | null;
    privacidad_aceptada_en: Date | null;
    datos_borrados_en: Date | null;
    estado: string;
  }>(`select * from public.citas where id = $1`, [id]);
  return rows[0]!;
}

beforeAll(async () => {
  await reiniciarDatos();
  n = await crearNegocioDePrueba('borrar');
  otroNegocio = await crearNegocioDePrueba('borrar-otro');
  ids.pasada = await insertarCita(n, { inicio: instante(ayer, '10:00'), estado: 'atendida', whatsapp: WHATSAPP });
  ids.futura = await insertarCita(n, { inicio: instante(dia, '10:00'), whatsapp: WHATSAPP });
  ids.futuraAtendida = await insertarCita(n, { inicio: instante(dia, '09:00'), estado: 'atendida', whatsapp: WHATSAPP });
  ids.deOtroCliente = await insertarCita(n, { inicio: instante(dia, '11:00'), whatsapp: OTRO_WHATSAPP });
  ids.enOtroNegocio = await insertarCita(otroNegocio, { inicio: instante(dia, '10:00'), whatsapp: WHATSAPP });
  expect((await iniciarSesion(n.email, CLAVE_PRUEBA)).ok).toBe(true);
});

afterAll(async () => {
  await cerrarSesion();
  await reiniciarDatos();
  await cerrarBd();
});

describe('borrarDatosCliente', () => {
  it('anonimiza las 3 citas del cliente y cancela la futura reservada', async () => {
    expect(await borrarDatosCliente(ids.pasada!)).toEqual({
      ok: true,
      datos: { citasAnonimizadas: 3, citasCanceladas: 1 },
    });
  });

  it('borra nombre, WhatsApp y aceptación, y registra cuándo se borraron', async () => {
    for (const id of [ids.pasada!, ids.futura!, ids.futuraAtendida!]) {
      expect(await cita(id)).toMatchObject({
        cliente_nombre: null,
        cliente_whatsapp: null,
        privacidad_aceptada_en: null,
        datos_borrados_en: expect.any(Date),
      });
    }
  });

  it('la cita pasada conserva su estado y la futura reservada queda cancelada', async () => {
    expect((await cita(ids.pasada!)).estado).toBe('atendida');
    expect((await cita(ids.futura!)).estado).toBe('cancelada');
    expect((await cita(ids.futuraAtendida!)).estado).toBe('atendida');
  });

  it('en la agenda la cita aparece sin cliente ("Cliente eliminado")', async () => {
    const r = await agendaDelDia(dia);
    const futura = r.ok ? r.datos.find((c) => c.id === ids.futura) : undefined;
    expect(futura).toMatchObject({ cliente: null, whatsapp: null });
  });

  it('no toca a otros clientes ni al mismo número en otro negocio', async () => {
    expect(await cita(ids.deOtroCliente!)).toMatchObject({ cliente_whatsapp: OTRO_WHATSAPP, estado: 'reservada' });
    expect(await cita(ids.enOtroNegocio!)).toMatchObject({ cliente_whatsapp: WHATSAPP, estado: 'reservada' });
  });

  it('la hora de la cita cancelada queda libre', async () => {
    const r = await reservar(clienteAnonimo(), n, { inicio: instante(dia, '10:00'), whatsapp: '3150000000' });
    expect(r.error).toBeNull();
  });

  it('la segunda vez responde DATOS_YA_BORRADOS', async () => {
    expect(await borrarDatosCliente(ids.futura!)).toEqual({ ok: false, codigo: 'DATOS_YA_BORRADOS' });
  });

  it('una cita de otro negocio responde CITA_NO_EXISTE y no se toca', async () => {
    expect(await borrarDatosCliente(ids.enOtroNegocio!)).toEqual({ ok: false, codigo: 'CITA_NO_EXISTE' });
    expect((await cita(ids.enOtroNegocio!)).cliente_whatsapp).toBe(WHATSAPP);
  });

  it('una cita que no existe responde CITA_NO_EXISTE', async () => {
    expect(await borrarDatosCliente(crypto.randomUUID())).toEqual({ ok: false, codigo: 'CITA_NO_EXISTE' });
  });
});
