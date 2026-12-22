/**
 * Enlace público del negocio (FR-002, FR-003, research.md R11). La base lo valida con CHECK,
 * UNIQUE y la tabla enlaces_reservados; aquí se genera y se revisa para avisar al instante.
 */

/** Copia de la tabla enlaces_reservados (tests/bd/negocio.test.ts verifica que coincidan). */
export const ENLACES_RESERVADOS = [
  'entrar',
  'registro',
  'recuperar',
  'panel',
  'privacidad',
  'api',
  'admin',
  'ayuda',
] as const;

export const ENLACE_MAXIMO = 50;
const FORMATO = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** 'Barbería El Parche' → 'barberia-el-parche': minúsculas, sin tildes ni símbolos, máximo 50. */
export function crearEnlace(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, ENLACE_MAXIMO)
    .replace(/-+$/, '');
}

export function esEnlaceValido(enlace: string): boolean {
  return (
    enlace.length >= 3 &&
    enlace.length <= ENLACE_MAXIMO &&
    FORMATO.test(enlace) &&
    !(ENLACES_RESERVADOS as readonly string[]).includes(enlace)
  );
}
