/** Traducción de errores de Supabase a códigos de contracts/rpc.md. */
import { describe, expect, it } from 'vitest';
import { codigoDeError } from './errores';

describe('codigoDeError', () => {
  it('usa el código que lanza la base de datos en el mensaje', () => {
    expect(codigoDeError({ message: 'HORA_NO_DISPONIBLE', code: 'P0001' })).toBe('HORA_NO_DISPONIBLE');
  });

  it('una violación de la restricción de exclusión es HORA_NO_DISPONIBLE', () => {
    expect(codigoDeError({ message: 'conflicting key value', code: '23P01' })).toBe('HORA_NO_DISPONIBLE');
  });

  it('un enlace repetido es ENLACE_EN_USO', () => {
    expect(
      codigoDeError({ message: 'duplicate key value violates unique constraint "negocios_enlace_key"', code: '23505' }),
    ).toBe('ENLACE_EN_USO');
  });

  it('una falla de red es SIN_CONEXION', () => {
    expect(codigoDeError(new TypeError('Failed to fetch'))).toBe('SIN_CONEXION');
    expect(codigoDeError({ message: 'TypeError: Failed to fetch', code: '' })).toBe('SIN_CONEXION');
  });

  it('cualquier otro error es DESCONOCIDO', () => {
    expect(codigoDeError({ message: 'permission denied for table citas', code: '42501' })).toBe('DESCONOCIDO');
    expect(codigoDeError(null)).toBe('DESCONOCIDO');
  });
});
