/**
 * Cálculo de horas disponibles (FR-011 a FR-014). Función pura: no lee el reloj; la hora
 * actual llega en `ahora` desde el servidor. crear_reserva vuelve a validar lo mismo en SQL.
 */

/** Intervalo de instantes semiabierto [inicio, fin). */
export type Rango = { inicio: Date; fin: Date };

const MINUTO_MS = 60_000;

function seCruzan(a: Rango, b: Rango): boolean {
  return a.inicio < b.fin && b.inicio < a.fin;
}

/**
 * Horas de inicio ordenadas en las que cabe el servicio completo:
 * - candidatas cada `intervaloMin` desde el inicio de cada rango de atención (FR-011);
 * - inicio + duración dentro del mismo rango (FR-012);
 * - sin cruzarse, ni en parte, con citas ocupadas ni bloqueos (FR-013);
 * - inicio estrictamente después de `ahora` (FR-014, igual que `p_inicio > now()`).
 */
export function calcularHorasDisponibles(entrada: {
  rangosAtencion: Rango[];
  duracionMin: number;
  ocupados: Rango[];
  bloqueos: Rango[];
  ahora: Date;
  intervaloMin?: number;
}): Date[] {
  const { rangosAtencion, duracionMin, ocupados, bloqueos, ahora } = entrada;
  const pasoMs = (entrada.intervaloMin ?? 30) * MINUTO_MS;
  const duracionMs = duracionMin * MINUTO_MS;
  const noDisponibles = [...ocupados, ...bloqueos];

  const horas: Date[] = [];
  for (const atencion of rangosAtencion) {
    const finRango = atencion.fin.getTime();
    for (let t = atencion.inicio.getTime(); t + duracionMs <= finRango; t += pasoMs) {
      const candidata: Rango = { inicio: new Date(t), fin: new Date(t + duracionMs) };
      if (t <= ahora.getTime()) continue;
      if (noDisponibles.some((r) => seCruzan(candidata, r))) continue;
      horas.push(candidata.inicio);
    }
  }
  return horas.sort((a, b) => a.getTime() - b.getTime());
}
