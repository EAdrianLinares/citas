/**
 * Mensajes en español claro para cada código de error de contracts/rpc.md (Principio I):
 * dicen qué pasó y qué hacer, sin términos técnicos.
 */

const MENSAJES = {
  NEGOCIO_NO_EXISTE: 'No encontramos este negocio. Revisa el enlace que te enviaron.',
  SERVICIO_NO_DISPONIBLE: 'Este servicio ya no está disponible. Elige otro.',
  DATOS_INVALIDOS: 'Revisa tu nombre y tu número de WhatsApp (10 dígitos, empieza por 3).',
  PRIVACIDAD_NO_ACEPTADA: 'Para reservar, acepta el aviso de privacidad.',
  HORA_PASADA: 'Esa hora ya pasó. Escoge otra.',
  FECHA_FUERA_DE_RANGO: 'Solo puedes reservar desde hoy hasta 5 días adelante.',
  FUERA_DE_HORARIO: 'Esa hora ya no está en el horario de atención. Escoge otra.',
  HORA_NO_DISPONIBLE: 'Esa hora ya no está disponible. Escoge otra.',
  LIMITE_CITAS:
    'Ya tienes 2 citas reservadas en este negocio. Si necesitas otra, escríbele por WhatsApp.',
  YA_TIENE_NEGOCIO: 'Tu cuenta ya tiene un negocio registrado.',
  ENLACE_INVALIDO: 'El enlace solo puede tener letras sin tilde, números y guiones (3 a 50).',
  ENLACE_RESERVADO: 'Ese enlace no se puede usar. Prueba con otro.',
  ENLACE_EN_USO: 'Ese enlace ya está en uso. Te sugerimos: {sugerencia}.',
  RANGOS_CRUZADOS: 'Dos rangos del mismo día se cruzan. Ajusta las horas.',
  BLOQUEO_CON_CITAS: 'Hay una cita a las {hora} en ese rango. Cancélala antes de crear el bloqueo.',
  CITA_NO_EXISTE: 'No encontramos esa cita. Recarga la agenda.',
  DATOS_YA_BORRADOS: 'Los datos de este cliente ya fueron borrados.',
  CUENTA_YA_EXISTE: 'Ya existe una cuenta con ese correo. Entra o recupera tu contraseña.',
  CLAVE_DEBIL: 'La contraseña debe tener al menos 6 caracteres.',
  DEMASIADOS_CORREOS: 'Ya enviamos un correo hace poco. Espera unos minutos e intenta de nuevo.',
  CORREO_SIN_CONFIRMAR: 'Primero confirma tu correo con el enlace que te enviamos.',
  CREDENCIALES_INVALIDAS: 'El correo o la contraseña no coinciden. Revísalos e intenta de nuevo.',
  SIN_CONEXION: 'No hay conexión. Revisa tus datos o wifi e intenta de nuevo.',
} as const;

/** Mensajes alternos cuando falta el dato que se iba a interpolar. */
const SIN_DATO: Partial<Record<CodigoDeError, string>> = {
  ENLACE_EN_USO: 'Ese enlace ya está en uso. Prueba con otro.',
  BLOQUEO_CON_CITAS: 'Hay una cita en ese rango. Cancélala antes de crear el bloqueo.',
};

const GENERICO = 'Algo salió mal. Intenta de nuevo en un momento.';

export type CodigoDeError = keyof typeof MENSAJES;

export const CODIGOS_DE_ERROR = Object.keys(MENSAJES) as CodigoDeError[];

function esCodigo(codigo: string): codigo is CodigoDeError {
  return Object.hasOwn(MENSAJES, codigo);
}

export function mensajeDeError(codigo: string, datos: Record<string, string> = {}): string {
  if (!esCodigo(codigo)) return GENERICO;
  const plantilla: string = MENSAJES[codigo];
  const faltaDato = [...plantilla.matchAll(/\{(\w+)\}/g)].some(([, clave]) => !datos[clave!]);
  if (faltaDato) return SIN_DATO[codigo] ?? GENERICO;
  return plantilla.replace(/\{(\w+)\}/g, (_, clave: string) => datos[clave]!);
}
