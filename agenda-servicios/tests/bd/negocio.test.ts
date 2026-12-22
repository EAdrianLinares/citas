/**
 * T059 (parte bd) y T060: crear el negocio de una cuenta y su enlace público
 * (US2-1, US2-2, FR-002, FR-003, contracts/rpc.md).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CLAVE_PRUEBA, bd, cerrarBd, crearNegocioDePrueba, crearUsuario, reiniciarDatos } from './ayudantes';
import { ENLACES_RESERVADOS } from '../../src/dominio/enlace';
import { cerrarSesion, iniciarSesion } from '../../src/datos/sesion';
import { actualizarNegocio, crearNegocio, enlaceDisponible } from '../../src/datos/negocio';

// Enlaces propios de esta prueba, para no chocar con negocios reales.
const ENLACE = 'prueba-bd-barberia-el-parche';

let primero: { id: string; email: string };
let segundo: { id: string; email: string };

beforeAll(async () => {
  await reiniciarDatos();
  primero = await crearUsuario('negocio-1');
  segundo = await crearUsuario('negocio-2');
});

afterAll(async () => {
  await cerrarSesion();
  await reiniciarDatos();
  await cerrarBd();
});

it('ENLACES_RESERVADOS en TypeScript coincide con la tabla enlaces_reservados', async () => {
  const { rows } = await bd().query<{ enlace: string }>(`select enlace from public.enlaces_reservados order by 1`);
  expect(rows.map((r) => r.enlace)).toEqual([...ENLACES_RESERVADOS].sort());
});

describe('crear_negocio', () => {
  it('crea el negocio con su enlace y un único profesional (US2-1)', async () => {
    expect((await iniciarSesion(primero.email, CLAVE_PRUEBA)).ok).toBe(true);
    const r = await crearNegocio('Barbería El Parche', ENLACE);
    expect(r).toEqual({ ok: true, datos: { negocioId: expect.any(String), enlace: ENLACE } });

    const { rows } = await bd().query(
      `select n.dueno_id, n.nombre, p.nombre as profesional
       from public.negocios n join public.profesionales p on p.negocio_id = n.id
       where n.enlace = $1`,
      [ENLACE],
    );
    expect(rows).toEqual([{ dueno_id: primero.id, nombre: 'Barbería El Parche', profesional: 'Barbería El Parche' }]);
  });

  it('una cuenta con negocio no puede crear otro: YA_TIENE_NEGOCIO', async () => {
    const r = await crearNegocio('Otro negocio', 'prueba-bd-otro-negocio');
    expect(r).toMatchObject({ ok: false, codigo: 'YA_TIENE_NEGOCIO' });
  });

  it('otro negocio con el mismo enlace recibe ENLACE_EN_USO con una sugerencia (US2-2)', async () => {
    expect((await iniciarSesion(segundo.email, CLAVE_PRUEBA)).ok).toBe(true);
    const r = await crearNegocio('Barbería El Parche', ENLACE);
    expect(r).toEqual({ ok: false, codigo: 'ENLACE_EN_USO', detalle: { sugerencia: `${ENLACE}-2` } });
  });

  it.each([
    ['panel', 'ENLACE_RESERVADO'],
    ['ab', 'ENLACE_INVALIDO'],
    ['Con Mayusculas', 'ENLACE_INVALIDO'],
    ['prueba-bd-', 'ENLACE_INVALIDO'],
  ])('el enlace %s responde %s', async (enlace, codigo) => {
    expect(await crearNegocio('Negocio de prueba', enlace)).toMatchObject({ ok: false, codigo });
  });

  it('un nombre vacío o de una letra responde DATOS_INVALIDOS', async () => {
    expect(await crearNegocio('   ', 'prueba-bd-sin-nombre')).toMatchObject({ ok: false, codigo: 'DATOS_INVALIDOS' });
    expect(await crearNegocio('A', 'prueba-bd-sin-nombre')).toMatchObject({ ok: false, codigo: 'DATOS_INVALIDOS' });
  });

  it('los intentos fallidos no dejaron negocio a la segunda cuenta', async () => {
    const { rows } = await bd().query(`select 1 from public.negocios where dueno_id = $1`, [segundo.id]);
    expect(rows).toHaveLength(0);
  });
});

describe('enlace_disponible', () => {
  it('un enlace libre está disponible', async () => {
    expect(await enlaceDisponible('prueba-bd-enlace-libre')).toEqual({ ok: true, datos: { disponible: true } });
  });

  it('un enlace en uso no está disponible y sugiere el siguiente libre', async () => {
    expect(await enlaceDisponible(ENLACE)).toEqual({
      ok: true,
      datos: { disponible: false, motivo: 'ENLACE_EN_USO', sugerencia: `${ENLACE}-2` },
    });
  });

  it('salta las sugerencias que también están en uso', async () => {
    const n = await crearNegocioDePrueba('sugerencia');
    await bd().query(`update public.negocios set enlace = $1 where id = $2`, [`${ENLACE}-2`, n.negocioId]);
    const r = await enlaceDisponible(ENLACE);
    expect(r).toMatchObject({ ok: true, datos: { sugerencia: `${ENLACE}-3` } });
  });

  it('un enlace reservado no está disponible y sugiere otro', async () => {
    expect(await enlaceDisponible('panel')).toEqual({
      ok: true,
      datos: { disponible: false, motivo: 'ENLACE_RESERVADO', sugerencia: 'panel-2' },
    });
  });

  it('un enlace mal formado no está disponible y no trae sugerencia', async () => {
    expect(await enlaceDisponible('Mal Enlace')).toEqual({
      ok: true,
      datos: { disponible: false, motivo: 'ENLACE_INVALIDO' },
    });
  });

  it('la sugerencia nunca pasa de 50 caracteres', async () => {
    const largo = `prueba-bd-${'x'.repeat(40)}`; // 50 caracteres
    await bd().query(`update public.negocios set enlace = $1 where enlace = $2`, [largo, ENLACE]);
    const r = await enlaceDisponible(largo);
    expect(r).toMatchObject({ ok: true, datos: { sugerencia: `prueba-bd-${'x'.repeat(38)}-2` } });
    await bd().query(`update public.negocios set enlace = $1 where enlace = $2`, [ENLACE, largo]);
  });

  it('se puede consultar sin sesión (registro)', async () => {
    await cerrarSesion();
    expect((await enlaceDisponible('prueba-bd-enlace-libre')).ok).toBe(true);
  });
});

describe('editar nombre y enlace del negocio', () => {
  let negocioId: string;
  beforeAll(async () => {
    expect((await iniciarSesion(primero.email, CLAVE_PRUEBA)).ok).toBe(true);
    const { rows } = await bd().query<{ id: string }>(`select id from public.negocios where dueno_id = $1`, [primero.id]);
    negocioId = rows[0]!.id;
  });

  it('cambia nombre y enlace', async () => {
    expect(await actualizarNegocio(negocioId, { nombre: 'El Parche', enlace: 'prueba-bd-el-parche' })).toEqual({
      ok: true,
      datos: null,
    });
    const { rows } = await bd().query(`select nombre, enlace from public.negocios where id = $1`, [negocioId]);
    expect(rows[0]).toEqual({ nombre: 'El Parche', enlace: 'prueba-bd-el-parche' });
  });

  it('un enlace que ya usa otro negocio responde ENLACE_EN_USO', async () => {
    expect(await actualizarNegocio(negocioId, { nombre: 'El Parche', enlace: `${ENLACE}-2` })).toMatchObject({
      ok: false,
      codigo: 'ENLACE_EN_USO',
    });
  });

  it('un enlace reservado responde ENLACE_RESERVADO', async () => {
    expect(await actualizarNegocio(negocioId, { nombre: 'El Parche', enlace: 'registro' })).toMatchObject({
      ok: false,
      codigo: 'ENLACE_RESERVADO',
    });
  });

  it('un enlace mal formado responde ENLACE_INVALIDO y un nombre vacío DATOS_INVALIDOS', async () => {
    expect(await actualizarNegocio(negocioId, { nombre: 'El Parche', enlace: 'Mal Enlace' })).toMatchObject({
      ok: false,
      codigo: 'ENLACE_INVALIDO',
    });
    expect(await actualizarNegocio(negocioId, { nombre: ' ', enlace: 'prueba-bd-el-parche' })).toMatchObject({
      ok: false,
      codigo: 'DATOS_INVALIDOS',
    });
  });
});
