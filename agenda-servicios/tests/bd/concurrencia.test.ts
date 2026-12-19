/**
 * T032 · Caso 5 de US1 (FR-020): dos clientes confirman casi a la vez. Siempre queda exactamente
 * una cita y el otro recibe HORA_NO_DISPONIBLE. Se repite varias veces porque una carrera puede
 * pasar por casualidad en un solo intento.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bd,
  cerrarBd,
  clienteAnonimo,
  crearNegocioDePrueba,
  crearServicio,
  diaHabilFuturo,
  instante,
  reiniciarDatos,
  reservar,
  type NegocioDePrueba,
} from './ayudantes';

const REPETICIONES = 20;
const dia = diaHabilFuturo(2);

let n: NegocioDePrueba;
let servicio60: string;

beforeAll(async () => {
  await reiniciarDatos();
  n = await crearNegocioDePrueba('concurrencia');
  servicio60 = await crearServicio(n, { nombre: 'Corte y barba', duracionMin: 60 });
});

afterAll(async () => {
  await reiniciarDatos();
  await cerrarBd();
});

async function borrarCitas() {
  await bd().query(`delete from public.citas where negocio_id = $1`, [n.negocioId]);
}

async function contarCitas(): Promise<number> {
  const { rows } = await bd().query<{ total: number }>(
    `select count(*)::int as total from public.citas where negocio_id = $1`,
    [n.negocioId],
  );
  return rows[0]!.total;
}

describe('reservas simultáneas (caso 5)', () => {
  it(
    `misma hora: exactamente 1 cita en ${REPETICIONES} intentos`,
    async () => {
      for (let i = 0; i < REPETICIONES; i++) {
        await borrarCitas();
        const [a, b] = await Promise.all([
          reservar(clienteAnonimo(), n, { inicio: instante(dia, '10:00'), whatsapp: '3001111111' }),
          reservar(clienteAnonimo(), n, { inicio: instante(dia, '10:00'), whatsapp: '3002222222' }),
        ]);
        const errores = [a.error?.message, b.error?.message].filter(Boolean);
        expect(errores).toEqual(['HORA_NO_DISPONIBLE']);
        expect(await contarCitas()).toBe(1);
      }
    },
    180_000,
  );

  it(
    `cruce parcial (10:00–11:00 contra 10:30–11:00): exactamente 1 cita en ${REPETICIONES} intentos`,
    async () => {
      for (let i = 0; i < REPETICIONES; i++) {
        await borrarCitas();
        const [a, b] = await Promise.all([
          reservar(clienteAnonimo(), n, { inicio: instante(dia, '10:00'), servicioId: servicio60, whatsapp: '3001111111' }),
          reservar(clienteAnonimo(), n, { inicio: instante(dia, '10:30'), whatsapp: '3002222222' }),
        ]);
        const errores = [a.error?.message, b.error?.message].filter(Boolean);
        expect(errores).toEqual(['HORA_NO_DISPONIBLE']);
        expect(await contarCitas()).toBe(1);
      }
    },
    180_000,
  );
});
