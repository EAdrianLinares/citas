/**
 * T024 y T025: cálculo de horas disponibles (FR-011 a FR-014).
 * Casos de aceptación 1, 2, 3, 4 y 6 de US1, más casos límite.
 * Todas las horas son del viernes 11 de diciembre de 2026 en Bogotá (UTC−5);
 * las pruebas corren con TZ=Europe/Madrid para comprobar que no depende del equipo.
 */
import { describe, expect, it } from 'vitest';
import { calcularHorasDisponibles, type Rango } from './disponibilidad';
import { rangoDiaCompleto } from './horario';

/** '09:30' → instante de ese viernes en Bogotá. */
const h = (hhmm: string) => new Date(`2026-12-11T${hhmm}:00-05:00`);
const rango = (inicio: string, fin: string): Rango => ({ inicio: h(inicio), fin: h(fin) });
/** Instantes → 'HH:mm' en Bogotá, para comparar fácil. */
const enTexto = (horas: Date[]) =>
  horas.map((d) => {
    const bogota = new Date(d.getTime() - 5 * 60 * 60 * 1000);
    return bogota.toISOString().slice(11, 16);
  });

/** Un minuto antes de abrir: nada del día ha pasado todavía. */
const temprano = new Date('2026-12-11T08:00:00-05:00');

const base = {
  rangosAtencion: [rango('09:00', '12:00')],
  duracionMin: 30,
  ocupados: [] as Rango[],
  bloqueos: [] as Rango[],
  ahora: temprano,
};

describe('calcularHorasDisponibles: criterios de aceptación', () => {
  it('(1) rango 9–12 y servicio de 30 min → 9:00 a 11:30 cada 30 min', () => {
    expect(enTexto(calcularHorasDisponibles(base))).toEqual([
      '09:00',
      '09:30',
      '10:00',
      '10:30',
      '11:00',
      '11:30',
    ]);
  });

  it('(2) una cita de 10:00 a 10:30 quita las 10:00', () => {
    const horas = enTexto(
      calcularHorasDisponibles({ ...base, ocupados: [rango('10:00', '10:30')] }),
    );
    expect(horas).toEqual(['09:00', '09:30', '10:30', '11:00', '11:30']);
  });

  it('(3) servicio de 60 min no ofrece las 11:30 porque no cabe antes de las 12', () => {
    const horas = enTexto(calcularHorasDisponibles({ ...base, duracionMin: 60 }));
    expect(horas).toEqual(['09:00', '09:30', '10:00', '10:30', '11:00']);
  });

  it('(4) un bloqueo de 10 a 11 quita toda hora que lo cruce', () => {
    const horas = enTexto(
      calcularHorasDisponibles({ ...base, duracionMin: 60, bloqueos: [rango('10:00', '11:00')] }),
    );
    // 9:00–10:00 solo toca el bloqueo; 9:30 y 10:30 lo cruzan en parte; 10:00 queda dentro.
    expect(horas).toEqual(['09:00', '11:00']);
  });

  it('(6) si ahora son las 10:10 no ofrece nada antes de las 10:30', () => {
    const horas = enTexto(calcularHorasDisponibles({ ...base, ahora: h('10:10') }));
    expect(horas).toEqual(['10:30', '11:00', '11:30']);
  });
});

describe('calcularHorasDisponibles: casos límite', () => {
  it('mañana y tarde (US2-4): horas en ambos rangos y ninguna entre 12 y 14', () => {
    const horas = enTexto(
      calcularHorasDisponibles({
        ...base,
        rangosAtencion: [rango('09:00', '12:00'), rango('14:00', '19:00')],
      }),
    );
    expect(horas).toEqual([
      '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
      '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30', '18:00', '18:30',
    ]);
  });

  it('una cita de 60 min quita también las horas que la cruzan en parte', () => {
    const horas = enTexto(
      calcularHorasDisponibles({ ...base, ocupados: [rango('10:00', '11:00')] }),
    );
    expect(horas).toEqual(['09:00', '09:30', '11:00', '11:30']);
  });

  it('servicio de 60 min no se monta sobre una cita que empieza a la media hora', () => {
    const horas = enTexto(
      calcularHorasDisponibles({ ...base, duracionMin: 60, ocupados: [rango('10:30', '11:00')] }),
    );
    expect(horas).toEqual(['09:00', '09:30', '11:00']);
  });

  it('una cita no se parte entre la mañana y la tarde', () => {
    const horas = enTexto(
      calcularHorasDisponibles({
        ...base,
        duracionMin: 60,
        rangosAtencion: [rango('09:00', '12:00'), rango('14:00', '19:00')],
      }),
    );
    expect(horas).not.toContain('11:30');
    expect(horas).not.toContain('18:30');
    expect(horas).toContain('11:00');
    expect(horas).toContain('18:00');
  });

  it('un rango que empieza a las 9:15 genera 9:15, 9:45…', () => {
    const horas = enTexto(
      calcularHorasDisponibles({ ...base, rangosAtencion: [rango('09:15', '11:15')] }),
    );
    expect(horas).toEqual(['09:15', '09:45', '10:15', '10:45']);
  });

  it('un día sin rangos (domingo cerrado) no tiene horas', () => {
    expect(calcularHorasDisponibles({ ...base, rangosAtencion: [] })).toEqual([]);
  });

  it('un servicio más largo que el rango no tiene horas', () => {
    expect(
      calcularHorasDisponibles({ ...base, rangosAtencion: [rango('09:00', '09:30')], duracionMin: 60 }),
    ).toEqual([]);
  });

  it('a la hora exacta de inicio ya no se ofrece (igual que crear_reserva: inicio > ahora)', () => {
    const horas = enTexto(calcularHorasDisponibles({ ...base, ahora: h('10:00') }));
    expect(horas).toEqual(['10:30', '11:00', '11:30']);
  });

  it('si el día ya terminó no hay horas', () => {
    expect(calcularHorasDisponibles({ ...base, ahora: h('12:00') })).toEqual([]);
  });

  it('devuelve las horas ordenadas aunque los rangos lleguen desordenados', () => {
    const horas = enTexto(
      calcularHorasDisponibles({
        ...base,
        rangosAtencion: [rango('14:00', '15:00'), rango('09:00', '10:00')],
      }),
    );
    expect(horas).toEqual(['09:00', '09:30', '14:00', '14:30']);
  });

  it('respeta otro intervalo si se indica', () => {
    const horas = enTexto(
      calcularHorasDisponibles({ ...base, rangosAtencion: [rango('09:00', '10:00')], intervaloMin: 15 }),
    );
    expect(horas).toEqual(['09:00', '09:15', '09:30']);
  });
});

describe('calcularHorasDisponibles: bloqueo de día completo (US4-2)', () => {
  it('no ofrece ninguna hora', () => {
    const horas = calcularHorasDisponibles({
      ...base,
      rangosAtencion: [rango('09:00', '12:00'), rango('14:00', '19:00')],
      bloqueos: [rangoDiaCompleto('2026-12-11')],
    });
    expect(horas).toEqual([]);
  });

  it('el bloqueo del día anterior no afecta este día', () => {
    const horas = calcularHorasDisponibles({ ...base, bloqueos: [rangoDiaCompleto('2026-12-10')] });
    expect(horas).toHaveLength(6);
  });
});
