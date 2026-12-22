/**
 * Convierte errores de Supabase (o de la red) en códigos de contracts/rpc.md, para que la
 * pantalla muestre el mensaje claro de src/dominio/errores.ts.
 */
import { CODIGOS_DE_ERROR, type CodigoDeError } from '../dominio/errores';

export type CodigoObtenido = CodigoDeError | 'DESCONOCIDO';

interface ErrorConCodigo {
  message?: string;
  code?: string;
  name?: string;
}

function esFallaDeRed(mensaje: string): boolean {
  // También solicitudes cortadas por el límite de tiempo (AbortSignal.timeout).
  return /failed to fetch|networkerror|load failed|network request failed|aborted|timed out/i.test(mensaje);
}

export function codigoDeError(error: unknown): CodigoObtenido {
  if (!error || typeof error !== 'object') return 'DESCONOCIDO';
  const { message = '', code = '', name = '' } = error as ErrorConCodigo;
  if (name === 'TimeoutError' || name === 'AbortError') return 'SIN_CONEXION';

  if (esFallaDeRed(message)) return 'SIN_CONEXION';
  if ((CODIGOS_DE_ERROR as string[]).includes(message)) return message as CodigoDeError;
  // Supabase Auth: límites de envío de correos y de solicitudes (plan gratis: pocos por hora).
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return 'DEMASIADOS_CORREOS';
  if (code === 'email_not_confirmed') return 'CORREO_SIN_CONFIRMAR';
  if (code === '23P01') return 'HORA_NO_DISPONIBLE';
  if (code === '23505' && message.includes('negocios_enlace_key')) return 'ENLACE_EN_USO';
  return 'DESCONOCIDO';
}
