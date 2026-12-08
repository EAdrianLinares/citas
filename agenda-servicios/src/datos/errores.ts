/**
 * Convierte errores de Supabase (o de la red) en códigos de contracts/rpc.md, para que la
 * pantalla muestre el mensaje claro de src/dominio/errores.ts.
 */
import { CODIGOS_DE_ERROR, type CodigoDeError } from '../dominio/errores';

export type CodigoObtenido = CodigoDeError | 'DESCONOCIDO';

interface ErrorConCodigo {
  message?: string;
  code?: string;
}

function esFallaDeRed(mensaje: string): boolean {
  return /failed to fetch|networkerror|load failed|network request failed/i.test(mensaje);
}

export function codigoDeError(error: unknown): CodigoObtenido {
  if (!error || typeof error !== 'object') return 'DESCONOCIDO';
  const { message = '', code = '' } = error as ErrorConCodigo;

  if (esFallaDeRed(message)) return 'SIN_CONEXION';
  if ((CODIGOS_DE_ERROR as string[]).includes(message)) return message as CodigoDeError;
  if (code === '23P01') return 'HORA_NO_DISPONIBLE';
  if (code === '23505' && message.includes('negocios_enlace_key')) return 'ENLACE_EN_USO';
  return 'DESCONOCIDO';
}
