/**
 * T008: reglas que protege la base de datos por sí sola (Principio III).
 * Referencia: specs/001-agenda-profesional-unico/data-model.md
 */
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  bd,
  cerrarBd,
  codigoDeError,
  crearNegocioDePrueba,
  crearUsuario,
  insertarCita,
  mensajeDeError,
  reiniciarDatos,
  type NegocioDePrueba,
} from './ayudantes';

// Lunes 7 de enero de 2030, hora de Colombia.
const LUNES = '2030-01-07';
const a = (hora: string) => `${LUNES}T${hora}:00-05:00`;

let n: NegocioDePrueba;

beforeEach(async () => {
  await reiniciarDatos();
  n = await crearNegocioDePrueba('esquema');
});

afterAll(async () => {
  await reiniciarDatos();
  await cerrarBd();
});

describe('citas: nunca dos citas cruzadas del mismo profesional (FR-020)', () => {
  it('rechaza una cita a la misma hora', async () => {
    await insertarCita(n, { inicio: a('10:00') });
    expect(await codigoDeError(insertarCita(n, { inicio: a('10:00') }))).toBe('23P01');
  });

  it('rechaza un cruce parcial (60 min a las 10:00 contra 30 min a las 10:30)', async () => {
    await insertarCita(n, { inicio: a('10:00'), duracionMin: 60 });
    expect(await codigoDeError(insertarCita(n, { inicio: a('10:30') }))).toBe('23P01');
  });

  it('permite citas que solo se tocan (10:00–10:30 y 10:30–11:00)', async () => {
    await insertarCita(n, { inicio: a('10:00') });
    expect(await codigoDeError(insertarCita(n, { inicio: a('10:30') }))).toBeNull();
  });

  it('una cita cancelada no ocupa el horario', async () => {
    await insertarCita(n, { inicio: a('10:00'), estado: 'cancelada' });
    expect(await codigoDeError(insertarCita(n, { inicio: a('10:00') }))).toBeNull();
  });

  it('"no llegó" sí ocupa el horario (FR-013)', async () => {
    await insertarCita(n, { inicio: a('10:00'), estado: 'no_llego' });
    expect(await codigoDeError(insertarCita(n, { inicio: a('10:00') }))).toBe('23P01');
  });

  it('reactivar una cancelada cuya hora ya se tomó falla', async () => {
    const cancelada = await insertarCita(n, { inicio: a('10:00'), estado: 'cancelada' });
    await insertarCita(n, { inicio: a('10:00') });
    const reactivar = bd().query(`update public.citas set estado = 'reservada' where id = $1`, [
      cancelada,
    ]);
    expect(await codigoDeError(reactivar)).toBe('23P01');
  });

  it('rechaza un WhatsApp mal formado', async () => {
    expect(await codigoDeError(insertarCita(n, { inicio: a('10:00'), whatsapp: '3001234567' }))).toBe(
      '23514',
    );
  });

  it('rechaza una cita con datos de cliente vacíos sin marca de borrado', async () => {
    const id = await insertarCita(n, { inicio: a('10:00') });
    const vaciar = bd().query(`update public.citas set cliente_nombre = null where id = $1`, [id]);
    expect(await codigoDeError(vaciar)).toBe('23514');
  });

  it('acepta una cita anonimizada (datos borrados)', async () => {
    const id = await insertarCita(n, { inicio: a('10:00') });
    const anonimizar = bd().query(
      `update public.citas set cliente_nombre = null, cliente_whatsapp = null,
         privacidad_aceptada_en = null, datos_borrados_en = now() where id = $1`,
      [id],
    );
    expect(await codigoDeError(anonimizar)).toBeNull();
  });
});

describe('servicios (FR-006)', () => {
  const insertarServicio = (precio: number, duracion: number) =>
    bd().query(
      `insert into public.servicios (negocio_id, nombre, precio_cop, duracion_min)
       values ($1, 'Prueba', $2, $3)`,
      [n.negocioId, precio, duracion],
    );

  it('rechaza precio negativo', async () => {
    expect(await codigoDeError(insertarServicio(-1, 30))).toBe('23514');
  });

  it('rechaza duración fuera de 5–480 minutos', async () => {
    expect(await codigoDeError(insertarServicio(30000, 4))).toBe('23514');
    expect(await codigoDeError(insertarServicio(30000, 481))).toBe('23514');
  });

  it('acepta precio $0 y los límites de duración', async () => {
    expect(await codigoDeError(insertarServicio(0, 5))).toBeNull();
    expect(await codigoDeError(insertarServicio(0, 480))).toBeNull();
  });
});

describe('horario semanal (FR-008)', () => {
  it('rechaza rangos cruzados el mismo día', async () => {
    const cruzado = bd().query(
      `insert into public.horario_semanal (negocio_id, profesional_id, dia_semana, rango)
       values ($1, $2, 1, '[11:00,13:00)')`,
      [n.negocioId, n.profesionalId],
    );
    expect(await codigoDeError(cruzado)).toBe('23P01');
  });

  it('permite el mismo rango otro día', async () => {
    const domingo = bd().query(
      `insert into public.horario_semanal (negocio_id, profesional_id, dia_semana, rango)
       values ($1, $2, 0, '[09:00,12:00)')`,
      [n.negocioId, n.profesionalId],
    );
    expect(await codigoDeError(domingo)).toBeNull();
  });
});

describe('negocios y enlaces (FR-002, FR-003)', () => {
  const insertarNegocio = async (enlace: string) => {
    const { id } = await crearUsuario(`enlace-${Math.random().toString(36).slice(2, 8)}`);
    return bd().query(`insert into public.negocios (dueno_id, nombre, enlace) values ($1, 'X Y', $2)`, [
      id,
      enlace,
    ]);
  };

  it('rechaza enlaces con mayúsculas, tildes, espacios o muy cortos', async () => {
    for (const enlace of ['Barberia', 'barbería', 'mi negocio', 'ab', '-inicio', 'doble--guion']) {
      expect(await codigoDeError(insertarNegocio(enlace)), enlace).toBe('23514');
    }
  });

  it('rechaza un enlace repetido', async () => {
    expect(await codigoDeError(insertarNegocio(n.enlace))).toBe('23505');
  });

  it('rechaza un enlace reservado al crear', async () => {
    expect(await mensajeDeError(insertarNegocio('panel'))).toBe('ENLACE_RESERVADO');
  });

  it('rechaza un enlace reservado al editar', async () => {
    const editar = bd().query(`update public.negocios set enlace = 'entrar' where id = $1`, [
      n.negocioId,
    ]);
    expect(await mensajeDeError(editar)).toBe('ENLACE_RESERVADO');
  });

  it('una cuenta solo puede tener un negocio', async () => {
    const segundo = bd().query(
      `insert into public.negocios (dueno_id, nombre, enlace) values ($1, 'Otro', 'otro-negocio')`,
      [n.usuarioId],
    );
    expect(await codigoDeError(segundo)).toBe('23505');
  });
});
