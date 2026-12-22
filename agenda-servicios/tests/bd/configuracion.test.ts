/**
 * T061: el profesional configura servicios y horario con su sesión (US2-3 a US2-5, FR-005,
 * FR-006, FR-008). Usa src/datos/panel.ts tal como lo usa la app.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CLAVE_PRUEBA,
  bd,
  cerrarBd,
  clienteAnonimo,
  crearNegocioDePrueba,
  reiniciarDatos,
  type NegocioDePrueba,
} from './ayudantes';
import { cerrarSesion, iniciarSesion } from '../../src/datos/sesion';
import {
  crearServicio,
  editarServicio,
  leerHorario,
  listarServicios,
  reemplazarDia,
} from '../../src/datos/panel';

let n: NegocioDePrueba;
let otro: NegocioDePrueba;

beforeAll(async () => {
  await reiniciarDatos();
  n = await crearNegocioDePrueba('config');
  otro = await crearNegocioDePrueba('config-otro');
  expect((await iniciarSesion(n.email, CLAVE_PRUEBA)).ok).toBe(true);
});

afterAll(async () => {
  await cerrarSesion();
  await reiniciarDatos();
  await cerrarBd();
});

async function publico() {
  const { data, error } = await clienteAnonimo().rpc('negocio_publico', { p_enlace: n.enlace });
  expect(error).toBeNull();
  return data as { tiene_horario: boolean; servicios: { id: string; nombre: string }[] };
}

describe('servicios (US2-3)', () => {
  let nuevoId: string;

  it('lista solo los servicios del propio negocio, también los inactivos', async () => {
    await bd().query(`insert into public.servicios (negocio_id, nombre, precio_cop, duracion_min, activo)
                      values ($1, 'Tinte', 80000, 90, false)`, [n.negocioId]);
    const r = await listarServicios();
    expect(r.ok && r.datos.map((s) => [s.nombre, s.activo])).toEqual([
      ['Corte clásico', true],
      ['Tinte', false],
    ]);
  });

  it('crea un servicio que aparece en su lista y en la página pública', async () => {
    const r = await crearServicio(n.negocioId, { nombre: 'Barba', precioCop: 20000, duracionMin: 30 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    nuevoId = r.datos.id;
    const lista = await listarServicios();
    expect(lista.ok && lista.datos.find((s) => s.id === nuevoId)).toEqual({
      id: nuevoId,
      nombre: 'Barba',
      precioCop: 20000,
      duracionMin: 30,
      activo: true,
    });
    expect((await publico()).servicios.map((s) => s.nombre)).toContain('Barba');
  });

  it('edita nombre, precio y duración', async () => {
    const r = await editarServicio(nuevoId, { nombre: 'Barba completa', precioCop: 25000, duracionMin: 45, activo: true });
    expect(r).toEqual({ ok: true, datos: null });
    const { rows } = await bd().query(`select nombre, precio_cop, duracion_min from public.servicios where id = $1`, [nuevoId]);
    expect(rows[0]).toEqual({ nombre: 'Barba completa', precio_cop: 25000, duracion_min: 45 });
  });

  it('desactivar lo quita de la página pública', async () => {
    expect((await editarServicio(nuevoId, { nombre: 'Barba completa', precioCop: 25000, duracionMin: 45, activo: false })).ok).toBe(true);
    expect((await publico()).servicios.map((s) => s.id)).not.toContain(nuevoId);
  });

  it('la base rechaza precio negativo y duración fuera de 5 a 480 min con DATOS_INVALIDOS', async () => {
    expect(await crearServicio(n.negocioId, { nombre: 'Malo', precioCop: -1, duracionMin: 30 })).toMatchObject({
      ok: false,
      codigo: 'DATOS_INVALIDOS',
    });
    expect(await editarServicio(nuevoId, { nombre: 'Malo', precioCop: 1000, duracionMin: 481, activo: true })).toMatchObject({
      ok: false,
      codigo: 'DATOS_INVALIDOS',
    });
  });

  it('no puede crear ni editar servicios de otro negocio', async () => {
    expect((await crearServicio(otro.negocioId, { nombre: 'Intruso', precioCop: 1, duracionMin: 30 })).ok).toBe(false);
    expect(await editarServicio(otro.servicioId, { nombre: 'Intruso', precioCop: 1, duracionMin: 30, activo: true })).toMatchObject({
      ok: false,
      codigo: 'SERVICIO_NO_DISPONIBLE',
    });
    const { rows } = await bd().query(`select nombre from public.servicios where id = $1`, [otro.servicioId]);
    expect(rows[0]).toEqual({ nombre: 'Corte clásico' });
  });
});

describe('horario semanal (US2-4)', () => {
  it('lee el horario por día de la semana, con los rangos ordenados', async () => {
    const r = await leerHorario();
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.datos[1]).toEqual([
      { inicio: '09:00', fin: '12:00' },
      { inicio: '14:00', fin: '19:00' },
    ]);
    expect(r.datos[0]).toEqual([]); // domingo cerrado
  });

  it('reemplaza los rangos de un día', async () => {
    expect(await reemplazarDia(n.negocioId, 1, [{ inicio: '08:00', fin: '13:00' }])).toEqual({ ok: true, datos: null });
    const r = await leerHorario();
    expect(r.ok && r.datos[1]).toEqual([{ inicio: '08:00', fin: '13:00' }]);
  });

  it('abre el domingo y lo vuelve a cerrar', async () => {
    expect((await reemplazarDia(n.negocioId, 0, [{ inicio: '10:00', fin: '14:00' }])).ok).toBe(true);
    let r = await leerHorario();
    expect(r.ok && r.datos[0]).toEqual([{ inicio: '10:00', fin: '14:00' }]);
    expect((await reemplazarDia(n.negocioId, 0, [])).ok).toBe(true);
    r = await leerHorario();
    expect(r.ok && r.datos[0]).toEqual([]);
  });

  it('rechaza rangos cruzados con RANGOS_CRUZADOS y deja el día como estaba', async () => {
    const r = await reemplazarDia(n.negocioId, 1, [
      { inicio: '09:00', fin: '12:00' },
      { inicio: '11:00', fin: '13:00' },
    ]);
    expect(r).toEqual({ ok: false, codigo: 'RANGOS_CRUZADOS' });
    const h = await leerHorario();
    expect(h.ok && h.datos[1]).toEqual([{ inicio: '08:00', fin: '13:00' }]);
  });

  it('la base también impide rangos cruzados aunque la pantalla falle', async () => {
    const { rows } = await bd().query<{ id: string }>(`select id from public.profesionales where negocio_id = $1`, [n.negocioId]);
    await expect(
      bd().query(
        `insert into public.horario_semanal (negocio_id, profesional_id, dia_semana, rango)
         values ($1, $2, 1, '[12:00,14:00)')`,
        [n.negocioId, rows[0]!.id],
      ),
    ).rejects.toMatchObject({ code: '23P01' });
  });

  it('rechaza un rango que termina antes de empezar con DATOS_INVALIDOS', async () => {
    expect(await reemplazarDia(n.negocioId, 2, [{ inicio: '12:00', fin: '09:00' }])).toEqual({
      ok: false,
      codigo: 'DATOS_INVALIDOS',
    });
  });

  it('no toca el horario de otro negocio', async () => {
    const { rows } = await bd().query(`select count(*)::int as total from public.horario_semanal where negocio_id = $1`, [otro.negocioId]);
    expect(rows[0]).toEqual({ total: 12 });
  });
});

describe('negocio sin servicios activos o sin horario (US2-5)', () => {
  it('sin horario, la página pública responde tiene_horario falso', async () => {
    for (const dia of [0, 1, 2, 3, 4, 5, 6]) expect((await reemplazarDia(n.negocioId, dia, [])).ok).toBe(true);
    expect((await publico()).tiene_horario).toBe(false);
  });

  it('sin servicios activos, la página pública no muestra servicios', async () => {
    const lista = await listarServicios();
    if (!lista.ok) throw new Error('no se pudo listar');
    for (const s of lista.datos) {
      expect((await editarServicio(s.id, { ...s, activo: false })).ok).toBe(true);
    }
    expect((await publico()).servicios).toEqual([]);
  });
});
