/** T029: datos del formulario de reserva (FR-017 a FR-019) y mensaje de confirmación (FR-022). */
import { describe, expect, it } from 'vitest';
import { mensajeConfirmacion, validarDatosReserva } from './reserva';

const validos = { nombre: 'Juan Pérez', whatsapp: '300 123 4567', aceptaPrivacidad: true };

/** Campos con error, en orden. */
const campos = (r: ReturnType<typeof validarDatosReserva>) => (r.ok ? [] : r.errores.map((e) => e.campo));

describe('validarDatosReserva', () => {
  it('acepta datos válidos y devuelve el WhatsApp normalizado', () => {
    expect(validarDatosReserva(validos)).toEqual({ ok: true, whatsapp: '573001234567' });
  });

  it('rechaza el nombre vacío o solo con espacios', () => {
    expect(campos(validarDatosReserva({ ...validos, nombre: '' }))).toEqual(['nombre']);
    expect(campos(validarDatosReserva({ ...validos, nombre: '   ' }))).toEqual(['nombre']);
  });

  it('rechaza un nombre de más de 80 letras', () => {
    expect(campos(validarDatosReserva({ ...validos, nombre: 'a'.repeat(81) }))).toEqual(['nombre']);
  });

  it('rechaza un WhatsApp inválido', () => {
    expect(campos(validarDatosReserva({ ...validos, whatsapp: '12345' }))).toEqual(['whatsapp']);
  });

  it('rechaza si no acepta el aviso de privacidad', () => {
    expect(campos(validarDatosReserva({ ...validos, aceptaPrivacidad: false }))).toEqual(['privacidad']);
  });

  it('informa todos los errores a la vez, cada uno con un mensaje que dice qué corregir', () => {
    const r = validarDatosReserva({ nombre: '', whatsapp: '12345', aceptaPrivacidad: false });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errores.map((e) => e.campo)).toEqual(['nombre', 'whatsapp', 'privacidad']);
    for (const e of r.errores) expect(e.mensaje.length).toBeGreaterThan(10);
    expect(r.errores[1]!.mensaje).toMatch(/10 dígitos/);
  });
});

describe('mensajeConfirmacion', () => {
  it('incluye negocio, servicio, día y hora en formato de Colombia', () => {
    // 20:00 UTC = 3:00 p. m. del viernes 11 de diciembre en Bogotá.
    const texto = mensajeConfirmacion({
      negocio: 'Barbería El Parche',
      servicio: 'Corte clásico',
      inicio: new Date('2026-12-11T20:00:00Z'),
    });
    expect(texto).toBe(
      'Tu cita de Corte clásico en Barbería El Parche es el viernes 11 de diciembre a las 3:00 p. m.',
    );
  });

  it('dice "a la 1:00" para la una', () => {
    const texto = mensajeConfirmacion({
      negocio: 'Barbería El Parche',
      servicio: 'Corte clásico',
      inicio: new Date('2026-12-11T13:00:00-05:00'),
    });
    expect(texto).toContain('a la 1:00 p. m.');
  });
});
