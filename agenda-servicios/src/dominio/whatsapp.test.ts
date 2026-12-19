/** T028: WhatsApp de Colombia en un formato único '573XXXXXXXXX' (FR-018, FR-031). */
import { describe, expect, it } from 'vitest';
import { enlaceWhatsapp, normalizarWhatsapp } from './whatsapp';

describe('normalizarWhatsapp', () => {
  it.each([
    ['300 123-4567', '573001234567'],
    ['+57 3001234567', '573001234567'],
    ['573001234567', '573001234567'],
    ['3001234567', '573001234567'],
    ['(300) 123 45 67', '573001234567'],
    ['+57 300-123-4567', '573001234567'],
    ['  3001234567  ', '573001234567'],
  ])('%s → %s', (entrada, esperado) => {
    expect(normalizarWhatsapp(entrada)).toBe(esperado);
  });

  it.each([
    ['12345'],
    ['6011234567'], // fijo de Bogotá, no es celular
    ['30012345678'], // 11 dígitos
    ['300123456'], // 9 dígitos
    ['+1 3001234567'], // otro indicativo
    ['576011234567'], // +57 pero no celular
    [''],
    ['   '],
    ['abc'],
  ])('%s → null', (entrada) => {
    expect(normalizarWhatsapp(entrada)).toBeNull();
  });
});

/** T053: enlace wa.me con el mensaje ya escrito (US5-1, US5-2, FR-026). Nada se envía solo. */
describe('enlaceWhatsapp', () => {
  const cita = {
    whatsapp: '573001234567',
    cliente: 'Juan',
    negocio: 'Barbería El Parche',
    servicio: 'Corte clásico',
    // 20:00 UTC = viernes 11 de diciembre, 3:00 p. m. en Bogotá.
    inicio: new Date('2026-12-11T20:00:00Z'),
  };

  /** Texto del parámetro `text`, ya decodificado. */
  const texto = (url: string) => new URL(url).searchParams.get('text');

  it('abre el chat del número del cliente', () => {
    const url = new URL(enlaceWhatsapp('confirmar', cita));
    expect(url.origin + url.pathname).toBe('https://wa.me/573001234567');
  });

  it('el mensaje de confirmar trae cliente, negocio, servicio, día y hora de Colombia', () => {
    expect(texto(enlaceWhatsapp('confirmar', cita))).toBe(
      'Hola Juan, te escribimos de Barbería El Parche para confirmar tu cita de Corte clásico ' +
        'el viernes 11 de diciembre a las 3:00 p. m. ¿Nos confirmas que vienes?',
    );
  });

  it('el mensaje de recordar es distinto y trae los mismos datos', () => {
    expect(texto(enlaceWhatsapp('recordar', cita))).toBe(
      'Hola Juan, te recordamos tu cita de Corte clásico en Barbería El Parche ' +
        'el viernes 11 de diciembre a las 3:00 p. m. ¡Te esperamos!',
    );
  });

  it('codifica el texto para la URL (espacios, tildes, signos)', () => {
    const url = enlaceWhatsapp('confirmar', cita);
    expect(url).toMatch(/^https:\/\/wa\.me\/573001234567\?text=/);
    expect(url).not.toMatch(/[ ¿á]/);
    expect(url).toContain('Barber%C3%ADa%20El%20Parche');
  });

  it('dice "a la 1:00" para la una', () => {
    const una = { ...cita, inicio: new Date('2026-12-11T13:00:00-05:00') };
    expect(texto(enlaceWhatsapp('recordar', una))).toContain('a la 1:00 p. m.');
  });
});
