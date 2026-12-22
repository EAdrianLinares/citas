/**
 * T071: bloqueos de tiempo (US4, FR-009, FR-010). El profesional crea y elimina bloqueos con su
 * sesión usando src/datos/panel.ts; el disparador de 0011 impide bloquear sobre citas activas.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  CLAVE_PRUEBA,
  bd,
  cerrarBd,
  clienteAnonimo,
  crearNegocioDePrueba,
  diaHabilFuturo,
  insertarCita,
  instante,
  mensajeDeError,
  reiniciarDatos,
  reservar,
  type NegocioDePrueba,
} from './ayudantes';
import { cerrarSesion, iniciarSesion } from '../../src/datos/sesion';
import { crearBloqueo, eliminarBloqueo, listarBloqueos } from '../../src/datos/panel';
import { rangoDiaCompleto } from '../../src/dominio/horario';

const dia = diaHabilFuturo(2);
const t = (hhmm: string) => new Date(instante(dia, hhmm));

let n: NegocioDePrueba;
let otro: NegocioDePrueba;

beforeAll(async () => {
  await reiniciarDatos();
  n = await crearNegocioDePrueba('bloqueos');
  otro = await crearNegocioDePrueba('bloqueos-otro');
  expect((await iniciarSesion(n.email, CLAVE_PRUEBA)).ok).toBe(true);
});

afterAll(async () => {
  await cerrarSesion();
  await reiniciarDatos();
  await cerrarBd();
});

beforeEach(async () => {
  await bd().query(`delete from public.citas where negocio_id = $1`, [n.negocioId]);
  await bd().query(`delete from public.bloqueos where negocio_id = $1`, [n.negocioId]);
});

interface Disponibilidad {
  bloqueos: { inicio: string; fin: string }[];
}

async function bloqueosPublicos(): Promise<number[][]> {
  const { data, error } = await clienteAnonimo().rpc('disponibilidad_publica', { p_enlace: n.enlace, p_fecha: dia });
  expect(error).toBeNull();
  return (data as Disponibilidad).bloqueos.map((b) => [Date.parse(b.inicio), Date.parse(b.fin)]);
}

async function contar(tabla: 'citas' | 'bloqueos'): Promise<number> {
  const { rows } = await bd().query<{ total: number }>(
    `select count(*)::int as total from public.${tabla} where negocio_id = $1`,
    [n.negocioId],
  );
  return rows[0]!.total;
}

describe('crear y eliminar bloqueos', () => {
  it('un bloqueo libre se crea y aparece en la disponibilidad pública (US4-1)', async () => {
    const r = await crearBloqueo(n.negocioId, { inicio: t('13:00'), fin: t('14:00'), nota: 'Almuerzo' });
    expect(r.ok).toBe(true);
    expect(await bloqueosPublicos()).toEqual([[t('13:00').getTime(), t('14:00').getTime()]]);
  });

  it('se lista entre los próximos bloqueos con su nota', async () => {
    await crearBloqueo(n.negocioId, { inicio: t('16:00'), fin: t('17:00') });
    await crearBloqueo(n.negocioId, { inicio: t('13:00'), fin: t('14:00'), nota: 'Almuerzo' });
    const r = await listarBloqueos();
    expect(r.ok && r.datos.map((b) => [b.inicio.getTime(), b.fin.getTime(), b.nota])).toEqual([
      [t('13:00').getTime(), t('14:00').getTime(), 'Almuerzo'],
      [t('16:00').getTime(), t('17:00').getTime(), null],
    ]);
  });

  it('no lista bloqueos que ya terminaron', async () => {
    await bd().query(
      `insert into public.bloqueos (negocio_id, profesional_id, rango)
       values ($1, $2, tstzrange(now() - interval '3 hours', now() - interval '2 hours', '[)'))`,
      [n.negocioId, n.profesionalId],
    );
    const r = await listarBloqueos();
    expect(r.ok && r.datos).toEqual([]);
  });

  it('el día completo se guarda de 00:00 a 00:00 del día siguiente (US4-2)', async () => {
    const completo = rangoDiaCompleto(dia);
    expect((await crearBloqueo(n.negocioId, completo)).ok).toBe(true);
    expect(await bloqueosPublicos()).toEqual([[completo.inicio.getTime(), completo.fin.getTime()]]);
  });

  it('al eliminarlo, sus horas vuelven a ofrecerse (US4-4)', async () => {
    const r = await crearBloqueo(n.negocioId, { inicio: t('13:00'), fin: t('14:00') });
    if (!r.ok) throw new Error(r.codigo);
    expect(await eliminarBloqueo(r.datos.id)).toEqual({ ok: true, datos: null });
    expect(await bloqueosPublicos()).toEqual([]);
    const reserva = await reservar(clienteAnonimo(), n, { inicio: instante(dia, '14:00') });
    expect(reserva.error).toBeNull();
  });

  it('los bloqueos pueden cruzarse entre ellos', async () => {
    expect((await crearBloqueo(n.negocioId, { inicio: t('13:00'), fin: t('15:00') })).ok).toBe(true);
    expect((await crearBloqueo(n.negocioId, { inicio: t('14:00'), fin: t('16:00') })).ok).toBe(true);
  });

  it('rechaza una nota de más de 80 caracteres', async () => {
    const r = await crearBloqueo(n.negocioId, { inicio: t('13:00'), fin: t('14:00'), nota: 'x'.repeat(81) });
    expect(r).toEqual({ ok: false, codigo: 'DATOS_INVALIDOS' });
  });

  it('rechaza un rango vacío o al revés', async () => {
    const r = await crearBloqueo(n.negocioId, { inicio: t('14:00'), fin: t('13:00') });
    expect(r).toEqual({ ok: false, codigo: 'DATOS_INVALIDOS' });
  });

  it('no deja eliminar bloqueos de otro negocio', async () => {
    const { rows } = await bd().query<{ id: string }>(
      `insert into public.bloqueos (negocio_id, profesional_id, rango)
       values ($1, $2, tstzrange($3::timestamptz, $4::timestamptz, '[)')) returning id`,
      [otro.negocioId, otro.profesionalId, instante(dia, '13:00'), instante(dia, '14:00')],
    );
    await eliminarBloqueo(rows[0]!.id);
    const quedan = await bd().query(`select 1 from public.bloqueos where id = $1`, [rows[0]!.id]);
    expect(quedan.rowCount).toBe(1);
  });
});

describe('bloqueos sobre citas (US4-3, FR-010)', () => {
  it('rechaza el bloqueo y dice a qué hora está la cita', async () => {
    await insertarCita(n, { inicio: instante(dia, '10:00') });
    const r = await crearBloqueo(n.negocioId, { inicio: t('10:00'), fin: t('11:00') });
    expect(r).toEqual({ ok: false, codigo: 'BLOQUEO_CON_CITAS', detalle: { hora: '10:00 a. m.' } });
    expect(await contar('bloqueos')).toBe(0);
  });

  it('nombra la primera cita en conflicto', async () => {
    await insertarCita(n, { inicio: instante(dia, '15:30') });
    await insertarCita(n, { inicio: instante(dia, '14:30') });
    const r = await crearBloqueo(n.negocioId, { inicio: t('14:00'), fin: t('17:00') });
    expect(!r.ok && r.detalle).toEqual({ hora: '2:30 p. m.' });
  });

  it('el día completo también se rechaza si hay citas ese día', async () => {
    await insertarCita(n, { inicio: instante(dia, '18:00') });
    const r = await crearBloqueo(n.negocioId, rangoDiaCompleto(dia));
    expect(!r.ok && r.codigo).toBe('BLOQUEO_CON_CITAS');
  });

  it('las citas canceladas no impiden el bloqueo', async () => {
    await insertarCita(n, { inicio: instante(dia, '10:00'), estado: 'cancelada' });
    expect((await crearBloqueo(n.negocioId, { inicio: t('10:00'), fin: t('11:00') })).ok).toBe(true);
  });

  it('las citas atendidas sí lo impiden', async () => {
    await insertarCita(n, { inicio: instante(dia, '10:00'), estado: 'atendida' });
    const r = await crearBloqueo(n.negocioId, { inicio: t('10:00'), fin: t('11:00') });
    expect(!r.ok && r.codigo).toBe('BLOQUEO_CON_CITAS');
  });

  it('una cita que solo toca el borde no lo impide', async () => {
    await insertarCita(n, { inicio: instante(dia, '09:30') }); // 9:30–10:00
    expect((await crearBloqueo(n.negocioId, { inicio: t('10:00'), fin: t('11:00') })).ok).toBe(true);
  });

  it('las citas de otro negocio no lo impiden', async () => {
    await insertarCita(otro, { inicio: instante(dia, '10:00') });
    expect((await crearBloqueo(n.negocioId, { inicio: t('10:00'), fin: t('11:00') })).ok).toBe(true);
    await bd().query(`delete from public.citas where negocio_id = $1`, [otro.negocioId]);
  });

  it('el disparador también revisa al cambiar el rango de un bloqueo', async () => {
    await insertarCita(n, { inicio: instante(dia, '10:00') });
    const r = await crearBloqueo(n.negocioId, { inicio: t('13:00'), fin: t('14:00') });
    if (!r.ok) throw new Error(r.codigo);
    const mensaje = await mensajeDeError(
      bd().query(
        `update public.bloqueos set rango = tstzrange($2::timestamptz, $3::timestamptz, '[)') where id = $1`,
        [r.datos.id, instante(dia, '09:00'), instante(dia, '11:00')],
      ),
    );
    expect(mensaje).toBe('BLOQUEO_CON_CITAS');
  });
});

describe('bloqueo y reserva a la vez sobre el mismo rango', () => {
  const REPETICIONES = 10;

  it(
    `nunca quedan los dos en ${REPETICIONES} intentos`,
    async () => {
      for (let i = 0; i < REPETICIONES; i++) {
        await bd().query(`delete from public.citas where negocio_id = $1`, [n.negocioId]);
        await bd().query(`delete from public.bloqueos where negocio_id = $1`, [n.negocioId]);
        const [bloqueo, reserva] = await Promise.all([
          crearBloqueo(n.negocioId, { inicio: t('10:00'), fin: t('11:00') }),
          reservar(clienteAnonimo(), n, { inicio: instante(dia, '10:30') }),
        ]);
        // Exactamente uno de los dos gana, y el otro recibe su error claro.
        expect(bloqueo.ok !== (reserva.error === null)).toBe(true);
        if (bloqueo.ok) expect(reserva.error?.message).toBe('HORA_NO_DISPONIBLE');
        else expect(bloqueo.codigo).toBe('BLOQUEO_CON_CITAS');
        expect((await contar('citas')) + (await contar('bloqueos'))).toBe(1);
      }
    },
    60_000,
  );
});
