/** T028: WhatsApp de Colombia en un formato único '573XXXXXXXXX' (FR-018, FR-031). */
import { describe, expect, it } from 'vitest';
import { normalizarWhatsapp } from './whatsapp';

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
