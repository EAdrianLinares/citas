/** T059: enlace público del negocio (FR-002, FR-003, research.md R11). */
import { describe, expect, it } from 'vitest';
import { crearEnlace, ENLACES_RESERVADOS, esEnlaceValido } from './enlace';

describe('crearEnlace', () => {
  it.each([
    ['Barbería El Parche', 'barberia-el-parche'],
    ['Peluquería Ñañita', 'peluqueria-nanita'],
    ['  Uñas & Spa  ', 'unas-spa'],
    ['Salón #1 de Bogotá!!', 'salon-1-de-bogota'],
    ['Corte---Fino', 'corte-fino'],
    ['ÁÉÍÓÚ üñ', 'aeiou-un'],
  ])('%s → %s', (nombre, esperado) => {
    expect(crearEnlace(nombre)).toBe(esperado);
  });

  it('recorta a 50 caracteres sin dejar un guion al final', () => {
    const enlace = crearEnlace(`${'a'.repeat(49)} bcd`);
    expect(enlace).toBe('a'.repeat(49));
    expect(crearEnlace('x'.repeat(80))).toHaveLength(50);
  });

  it('un nombre sin letras ni números da un texto vacío', () => {
    expect(crearEnlace('¡¿?!')).toBe('');
  });
});

describe('esEnlaceValido', () => {
  it.each(['barberia-el-parche', 'abc', 'salon-1', 'a'.repeat(50)])('%s es válido', (enlace) => {
    expect(esEnlaceValido(enlace)).toBe(true);
  });

  it.each([
    ['ab', 'muy corto'],
    ['a'.repeat(51), 'muy largo'],
    ['Barberia', 'mayúsculas'],
    ['barbería', 'tilde'],
    ['-barberia', 'empieza con guion'],
    ['barberia-', 'termina con guion'],
    ['barberia--parche', 'guiones seguidos'],
    ['barberia parche', 'espacio'],
  ])('%s no es válido (%s)', (enlace) => {
    expect(esEnlaceValido(enlace)).toBe(false);
  });

  it('los enlaces reservados de contracts/rutas.md no son válidos', () => {
    expect([...ENLACES_RESERVADOS].sort()).toEqual(
      ['admin', 'api', 'ayuda', 'entrar', 'panel', 'privacidad', 'recuperar', 'registro'].sort(),
    );
    for (const reservado of ENLACES_RESERVADOS) expect(esEnlaceValido(reservado)).toBe(false);
  });
});
