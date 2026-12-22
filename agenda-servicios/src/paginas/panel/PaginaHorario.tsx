/**
 * Horario semanal (ruta /panel/horario, US2-4, FR-008): cada día abierto o cerrado, con uno o más
 * rangos (mañana y tarde). Avisa al instante si dos rangos se cruzan (rangosSeCruzan).
 */
import { useEffect, useState } from 'react';
import { Boton } from '../../componentes/Boton';
import { Cargando } from '../../componentes/Cargando';
import { MensajeError } from '../../componentes/MensajeError';
import { useNegocio } from '../../componentes/RutaProtegida';
import { rangosSeCruzan, type RangoHoras } from '../../dominio/horario';
import { mensajeDeError } from '../../dominio/errores';
import { leerHorario, reemplazarDia, type HorarioSemanal } from '../../datos/panel';
import type { CodigoObtenido } from '../../datos/errores';
import { EncabezadoPanel } from './EncabezadoPanel';

/** Lunes primero; 0 = domingo (como en la base). */
const DIAS: { dia: number; nombre: string }[] = [
  { dia: 1, nombre: 'Lunes' },
  { dia: 2, nombre: 'Martes' },
  { dia: 3, nombre: 'Miércoles' },
  { dia: 4, nombre: 'Jueves' },
  { dia: 5, nombre: 'Viernes' },
  { dia: 6, nombre: 'Sábado' },
  { dia: 0, nombre: 'Domingo' },
];

const aMinutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const aHora = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** Rango para "Agregar rango": 9:00–18:00 si el día está vacío; si no, después del último. */
function rangoSiguiente(rangos: RangoHoras[]): RangoHoras {
  if (rangos.length === 0) return { inicio: '09:00', fin: '18:00' };
  const ultimoFin = Math.max(...rangos.map((r) => aMinutos(r.fin)));
  const inicio = Math.min(ultimoFin + 60, 22 * 60);
  return { inicio: aHora(inicio), fin: aHora(Math.min(inicio + 180, 23 * 60 + 30)) };
}

/** Problema de los rangos de un día, o null si están bien. */
function problemaDelDia(rangos: RangoHoras[]): string | null {
  if (rangos.some((r) => !r.inicio || !r.fin)) return 'Completa la hora de inicio y de fin.';
  if (rangos.some((r) => r.inicio >= r.fin)) return 'La hora de fin debe ser después de la de inicio.';
  if (rangosSeCruzan(rangos)) return mensajeDeError('RANGOS_CRUZADOS');
  return null;
}

type Carga = { tipo: 'cargando' } | { tipo: 'error'; codigo: CodigoObtenido } | { tipo: 'listo' };

export default function PaginaHorario() {
  const negocio = useNegocio();
  const [carga, setCarga] = useState<Carga>({ tipo: 'cargando' });
  const [intento, setIntento] = useState(0);
  const [guardado, setGuardado] = useState<HorarioSemanal>({});
  const [horario, setHorario] = useState<HorarioSemanal>({});
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [erroresDia, setErroresDia] = useState<Record<number, string>>({});

  useEffect(() => {
    let vigente = true;
    leerHorario().then((r) => {
      if (!vigente) return;
      if (!r.ok) return setCarga({ tipo: 'error', codigo: r.codigo });
      setGuardado(r.datos);
      setHorario(r.datos);
      setCarga({ tipo: 'listo' });
    });
    return () => {
      vigente = false;
    };
  }, [intento]);

  const cambiarDia = (dia: number, rangos: RangoHoras[]) => {
    setHorario((h) => ({ ...h, [dia]: rangos }));
    setAviso(null);
    setErroresDia((e) => {
      const { [dia]: _, ...resto } = e;
      return resto;
    });
  };

  const diasCambiados = DIAS.map((d) => d.dia).filter(
    (dia) => JSON.stringify(horario[dia] ?? []) !== JSON.stringify(guardado[dia] ?? []),
  );
  const hayProblemas = DIAS.some((d) => problemaDelDia(horario[d.dia] ?? []) !== null);

  async function guardar() {
    setGuardando(true);
    setAviso(null);
    const fallidos: Record<number, string> = {};
    const nuevoGuardado = { ...guardado };
    for (const dia of diasCambiados) {
      const rangos = [...(horario[dia] ?? [])].sort((a, b) => a.inicio.localeCompare(b.inicio));
      const r = await reemplazarDia(negocio.id, dia, rangos);
      if (r.ok) nuevoGuardado[dia] = rangos;
      else fallidos[dia] = mensajeDeError(r.codigo);
    }
    setGuardando(false);
    setGuardado(nuevoGuardado);
    setHorario((h) => {
      const ordenado = { ...h };
      for (const dia of Object.keys(nuevoGuardado)) {
        if (!fallidos[Number(dia)]) ordenado[Number(dia)] = nuevoGuardado[Number(dia)]!;
      }
      return ordenado;
    });
    setErroresDia(fallidos);
    setAviso(
      Object.keys(fallidos).length === 0
        ? { tipo: 'ok', texto: 'Horario guardado. Tus clientes ya ven las horas nuevas.' }
        : { tipo: 'error', texto: 'Algunos días no se guardaron. Revisa los mensajes en rojo.' },
    );
  }

  if (carga.tipo === 'cargando') return <Cargando />;
  if (carga.tipo === 'error') {
    return (
      <main className="mx-auto max-w-md p-4">
        <MensajeError codigo={carga.codigo} onReintentar={() => setIntento((i) => i + 1)} />
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4 pb-28">
      <EncabezadoPanel titulo="Horario de atención" />
      <p className="text-slate-600">
        Marca los días que atiendes. Puedes poner más de un rango por día, por ejemplo mañana y tarde.
      </p>

      {DIAS.map(({ dia, nombre }) => {
        const rangos = horario[dia] ?? [];
        const abierto = rangos.length > 0;
        const problema = problemaDelDia(rangos) ?? erroresDia[dia];
        return (
          <section key={dia} className="rounded-xl border border-slate-200 p-4">
            <label className="flex min-h-12 items-center justify-between gap-3">
              <span className="font-semibold text-marca-oscuro">{nombre}</span>
              <span className="flex items-center gap-2 text-sm text-slate-600">
                {abierto ? 'Abierto' : 'Cerrado'}
                <input
                  type="checkbox"
                  checked={abierto}
                  onChange={(e) => cambiarDia(dia, e.target.checked ? [rangoSiguiente([])] : [])}
                  className="h-6 w-6 accent-marca-azul"
                />
              </span>
            </label>

            {abierto && (
              <div className="mt-2 flex flex-col gap-2">
                {rangos.map((r, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type="time"
                      step={1800}
                      aria-label={`${nombre}, rango ${i + 1}: desde`}
                      value={r.inicio}
                      onChange={(e) => cambiarDia(dia, rangos.map((x, j) => (j === i ? { ...x, inicio: e.target.value } : x)))}
                      className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 px-2 text-base"
                    />
                    <span className="text-slate-500">a</span>
                    <input
                      type="time"
                      step={1800}
                      aria-label={`${nombre}, rango ${i + 1}: hasta`}
                      value={r.fin}
                      onChange={(e) => cambiarDia(dia, rangos.map((x, j) => (j === i ? { ...x, fin: e.target.value } : x)))}
                      className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 px-2 text-base"
                    />
                    <button
                      type="button"
                      aria-label={`Quitar rango ${i + 1} del ${nombre}`}
                      onClick={() => cambiarDia(dia, rangos.filter((_, j) => j !== i))}
                      className="min-h-12 min-w-12 rounded-xl text-xl text-slate-500 hover:bg-slate-100"
                    >
                      ×
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => cambiarDia(dia, [...rangos, rangoSiguiente(rangos)])}
                  className="min-h-12 self-start font-semibold text-marca-azul underline underline-offset-4"
                >
                  + Agregar otro rango
                </button>
              </div>
            )}
            {problema && <p className="mt-2 text-sm text-red-700">{problema}</p>}
          </section>
        );
      })}

      <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white p-4">
        <div className="mx-auto flex max-w-md flex-col gap-2">
          {aviso && (
            <p role="status" className={aviso.tipo === 'ok' ? 'text-sm text-emerald-800' : 'text-sm text-red-700'}>
              {aviso.texto}
            </p>
          )}
          <Boton cargando={guardando} disabled={diasCambiados.length === 0 || hayProblemas} onClick={guardar}>
            {diasCambiados.length === 0 ? 'Sin cambios' : 'Guardar horario'}
          </Boton>
        </div>
      </div>
    </main>
  );
}
