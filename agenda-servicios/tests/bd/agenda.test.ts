/**
 * T044: agenda del profesional con su sesión (US3-1 a US3-5, FR-024, FR-025).
 * Usa src/datos/sesion.ts y src/datos/panel.ts tal como las usa la app.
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
import { cerrarSesion, iniciarSesion, negocioDelUsuario } from '../../src/datos/sesion';
import { agendaDelDia, cambiarEstado, obtenerCita } from '../../src/datos/panel';

const dia = diaHabilFuturo(2);
/** Día siguiente a `dia` (puede ser domingo; da igual para la agenda). */
const diaSiguiente = new Date(new Date(`${dia}T12:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);

let n: NegocioDePrueba;
let otro: NegocioDePrueba;
const ids: Record<string, string> = {};

const horaBogota = (d: Date) => new Date(d.getTime() - 5 * 3_600_000).toISOString().slice(11, 16);

beforeAll(async () => {
  await reiniciarDatos();
  n = await crearNegocioDePrueba('agenda');
  otro = await crearNegocioDePrueba('agenda-otro');
  // Desordenadas a propósito.
  ids.tarde = await insertarCita(n, { inicio: instante(dia, '15:00'), whatsapp: '573001000003' });
  ids.temprano = await insertarCita(n, { inicio: instante(dia, '09:00'), whatsapp: '573001000001' });
  ids.medio = await insertarCita(n, { inicio: instante(dia, '11:00'), duracionMin: 60, whatsapp: '573001000002' });
  ids.otroDia = await insertarCita(n, { inicio: instante(diaSiguiente, '09:00') });
  ids.ajena = await insertarCita(otro, { inicio: instante(dia, '10:00') });

  const r = await iniciarSesion(n.email, CLAVE_PRUEBA);
  expect(r.ok).toBe(true);
});

afterAll(async () => {
  await cerrarSesion();
  await reiniciarDatos();
  await cerrarBd();
});

describe('sesión', () => {
  it('con sesión se obtiene el negocio del usuario', async () => {
    const r = await negocioDelUsuario();
    expect(r).toEqual({ ok: true, datos: { id: n.negocioId, nombre: 'Negocio agenda', enlace: n.enlace } });
  });

  it('una contraseña equivocada responde CREDENCIALES_INVALIDAS', async () => {
    // Un intento fallido no cierra la sesión que ya estaba abierta.
    const r = await iniciarSesion('nadie@test.local', 'otra-clave-123');
    expect(r).toEqual({ ok: false, codigo: 'CREDENCIALES_INVALIDAS' });
  });
});

describe('agendaDelDia', () => {
  it('muestra las citas del día ordenadas por hora con servicio, cliente y estado (US3-1)', async () => {
    const r = await agendaDelDia(dia);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.datos.map((c) => horaBogota(c.inicio))).toEqual(['09:00', '11:00', '15:00']);
    expect(r.datos[1]).toMatchObject({
      id: ids.medio,
      servicio: 'Corte clásico',
      cliente: 'Cliente de prueba',
      whatsapp: '573001000002',
      estado: 'reservada',
      precioCop: 30000,
    });
    expect(r.datos[1]!.fin.getTime() - r.datos[1]!.inicio.getTime()).toBe(60 * 60_000);
  });

  it('no muestra citas de otro negocio', async () => {
    const r = await agendaDelDia(dia);
    expect(r.ok && r.datos.map((c) => c.id)).not.toContain(ids.ajena);
  });

  it('al pasar al día siguiente muestra las citas de ese día (US3-5)', async () => {
    const r = await agendaDelDia(diaSiguiente);
    expect(r.ok && r.datos.map((c) => c.id)).toEqual([ids.otroDia]);
  });

  it('un día sin citas devuelve una lista vacía', async () => {
    expect(await agendaDelDia(fechaBogota(20))).toEqual({ ok: true, datos: [] });
  });
});

describe('obtenerCita', () => {
  it('devuelve el detalle de una cita propia', async () => {
    const r = await obtenerCita(ids.temprano!);
    expect(r.ok && r.datos).toMatchObject({ id: ids.temprano, cliente: 'Cliente de prueba' });
  });

  it('una cita de otro negocio responde CITA_NO_EXISTE', async () => {
    expect(await obtenerCita(ids.ajena!)).toEqual({ ok: false, codigo: 'CITA_NO_EXISTE' });
  });
});

describe('cambiarEstado', () => {
  async function estadoEnBd(id: string) {
    const { rows } = await bd().query<{ estado: string }>(`select estado from public.citas where id = $1`, [id]);
    return rows[0]!.estado;
  }

  it('marca "atendido" (US3-2)', async () => {
    expect((await cambiarEstado(ids.temprano!, 'atendida')).ok).toBe(true);
    expect(await estadoEnBd(ids.temprano!)).toBe('atendida');
  });

  it('marca "no llegó" (US3-3)', async () => {
    expect((await cambiarEstado(ids.medio!, 'no_llego')).ok).toBe(true);
    expect(await estadoEnBd(ids.medio!)).toBe('no_llego');
  });

  it('corrige un estado marcado por error', async () => {
    expect((await cambiarEstado(ids.temprano!, 'no_llego')).ok).toBe(true);
    expect((await cambiarEstado(ids.temprano!, 'reservada')).ok).toBe(true);
    expect(await estadoEnBd(ids.temprano!)).toBe('reservada');
  });

  it('una cita de otro negocio responde CITA_NO_EXISTE y no cambia', async () => {
    expect(await cambiarEstado(ids.ajena!, 'cancelada')).toEqual({ ok: false, codigo: 'CITA_NO_EXISTE' });
    expect(await estadoEnBd(ids.ajena!)).toBe('reservada');
  });

  it('cancelar libera la hora para una nueva reserva (US3-4)', async () => {
    expect((await cambiarEstado(ids.tarde!, 'cancelada')).ok).toBe(true);
    const nueva = await reservar(clienteAnonimo(), n, { inicio: instante(dia, '15:00'), whatsapp: '3009998877' });
    expect(nueva.error).toBeNull();
  });

  it('reactivar una cancelada cuya hora ya se tomó responde HORA_NO_DISPONIBLE', async () => {
    expect(await cambiarEstado(ids.tarde!, 'reservada')).toEqual({ ok: false, codigo: 'HORA_NO_DISPONIBLE' });
    expect(await estadoEnBd(ids.tarde!)).toBe('cancelada');
  });
});
