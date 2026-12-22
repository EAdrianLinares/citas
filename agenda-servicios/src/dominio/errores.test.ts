/** T011: cada código de error tiene un mensaje claro en español (Principio I, contracts/rpc.md). */
import { describe, expect, it } from 'vitest';
import { CODIGOS_DE_ERROR, mensajeDeError } from './errores';

const CODIGOS_DEL_CONTRATO = [
  'NEGOCIO_NO_EXISTE',
  'SERVICIO_NO_DISPONIBLE',
  'DATOS_INVALIDOS',
  'PRIVACIDAD_NO_ACEPTADA',
  'HORA_PASADA',
  'FECHA_FUERA_DE_RANGO',
  'FUERA_DE_HORARIO',
  'HORA_NO_DISPONIBLE',
  'LIMITE_CITAS',
  'YA_TIENE_NEGOCIO',
  'ENLACE_INVALIDO',
  'ENLACE_RESERVADO',
  'ENLACE_EN_USO',
  'RANGOS_CRUZADOS',
  'BLOQUEO_CON_CITAS',
  'CITA_NO_EXISTE',
  'DATOS_YA_BORRADOS',
  'CREDENCIALES_INVALIDAS',
  'CUENTA_YA_EXISTE',
  'CLAVE_DEBIL',
  'DEMASIADOS_CORREOS',
  'CORREO_SIN_CONFIRMAR',
  'SIN_CONEXION',
];

const GENERICO = 'Algo salió mal. Intenta de nuevo en un momento.';

describe('mensajeDeError', () => {
  it('cubre todos los códigos de contracts/rpc.md', () => {
    expect([...CODIGOS_DE_ERROR].sort()).toEqual([...CODIGOS_DEL_CONTRATO].sort());
  });

  it.each(CODIGOS_DEL_CONTRATO)('%s tiene un mensaje propio, sin códigos ni términos técnicos', (codigo) => {
    const mensaje = mensajeDeError(codigo, { sugerencia: 'x', hora: '10:00 a. m.' });
    expect(mensaje).not.toBe(GENERICO);
    expect(mensaje).not.toMatch(/[A-Z]{2,}_[A-Z]/);
    expect(mensaje).not.toMatch(/error|exception|sql|null/i);
  });

  it('mensajes exactos de la reserva', () => {
    expect(mensajeDeError('HORA_NO_DISPONIBLE')).toBe('Esa hora ya no está disponible. Escoge otra.');
    expect(mensajeDeError('LIMITE_CITAS')).toBe(
      'Ya tienes 2 citas reservadas en este negocio. Si necesitas otra, escríbele por WhatsApp.',
    );
    expect(mensajeDeError('SIN_CONEXION')).toBe(
      'No hay conexión. Revisa tus datos o wifi e intenta de nuevo.',
    );
  });

  it('ENLACE_EN_USO incluye la sugerencia', () => {
    expect(mensajeDeError('ENLACE_EN_USO', { sugerencia: 'barberia-el-parche-2' })).toBe(
      'Ese enlace ya está en uso. Te sugerimos: barberia-el-parche-2.',
    );
  });

  it('ENLACE_EN_USO sin sugerencia no deja marcadores vacíos', () => {
    expect(mensajeDeError('ENLACE_EN_USO')).toBe('Ese enlace ya está en uso. Prueba con otro.');
  });

  it('BLOQUEO_CON_CITAS incluye la hora de la cita', () => {
    expect(mensajeDeError('BLOQUEO_CON_CITAS', { hora: '10:00 a. m.' })).toBe(
      'Hay una cita a las 10:00 a. m. en ese rango. Cancélala antes de crear el bloqueo.',
    );
  });

  it('un código desconocido devuelve el mensaje genérico', () => {
    expect(mensajeDeError('ALGO_RARO')).toBe(GENERICO);
    expect(mensajeDeError('')).toBe(GENERICO);
  });
});
