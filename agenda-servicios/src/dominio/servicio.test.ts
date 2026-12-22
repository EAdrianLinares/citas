/** Datos de un servicio en el formulario del panel (FR-005, FR-006). */
import { describe, expect, it } from 'vitest';
import { textoServicio, validarServicio } from './servicio';

const campos = (r: ReturnType<typeof validarServicio>) => (r.ok ? [] : r.errores.map((e) => e.campo));

describe('validarServicio', () => {
  it('acepta un servicio válido y limpia los datos', () => {
    expect(validarServicio({ nombre: '  Corte clásico ', precio: '30.000', duracion: '30' })).toEqual({
      ok: true,
      datos: { nombre: 'Corte clásico', precioCop: 30000, duracionMin: 30 },
    });
  });

  it('acepta precio con signo pesos o en cero', () => {
    expect(validarServicio({ nombre: 'Revisión', precio: '$0', duracion: '15' })).toMatchObject({ ok: true });
    expect(validarServicio({ nombre: 'Tinte', precio: '$ 45.000', duracion: '90' })).toMatchObject({
      ok: true,
      datos: { precioCop: 45000 },
    });
  });

  it('rechaza nombre vacío o de más de 60 letras', () => {
    expect(campos(validarServicio({ nombre: ' ', precio: '1000', duracion: '30' }))).toEqual(['nombre']);
    expect(campos(validarServicio({ nombre: 'a'.repeat(61), precio: '1000', duracion: '30' }))).toEqual(['nombre']);
  });

  it.each(['', 'abc', '-5000', '30000,50', '30.000,5'])('rechaza el precio %s', (precio) => {
    expect(campos(validarServicio({ nombre: 'Corte', precio, duracion: '30' }))).toEqual(['precio']);
  });

  it.each(['', '4', '481', '30.5', 'media hora'])('rechaza la duración %s (5 a 480 min)', (duracion) => {
    expect(campos(validarServicio({ nombre: 'Corte', precio: '1000', duracion }))).toEqual(['duracion']);
  });

  it('acepta los límites de duración 5 y 480', () => {
    expect(validarServicio({ nombre: 'Corte', precio: '1000', duracion: '5' }).ok).toBe(true);
    expect(validarServicio({ nombre: 'Corte', precio: '1000', duracion: '480' }).ok).toBe(true);
  });
});

describe('textoServicio', () => {
  it('US2-3: "Corte clásico · $30.000 · 30 min"', () => {
    expect(textoServicio({ nombre: 'Corte clásico', precioCop: 30000, duracionMin: 30 })).toBe(
      'Corte clásico · $30.000 · 30 min',
    );
  });
});
