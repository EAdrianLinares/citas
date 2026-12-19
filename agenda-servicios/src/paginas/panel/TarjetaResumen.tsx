/** Resumen del día arriba de la agenda (US6, FR-027). */
import { formatearPesos } from '../../dominio/formato';
import type { ResumenDia } from '../../dominio/resumen';

export function TarjetaResumen({ resumen }: { resumen: ResumenDia }) {
  const datos: { etiqueta: string; valor: number }[] = [
    { etiqueta: 'Citas', valor: resumen.citas },
    { etiqueta: 'Atendidas', valor: resumen.atendidas },
    { etiqueta: 'No llegó', valor: resumen.noLlego },
    { etiqueta: 'Sin marcar', valor: resumen.sinMarcar },
  ];
  return (
    <section aria-label="Resumen del día" className="rounded-xl bg-marca-oscuro p-4 text-white">
      <dl className="grid grid-cols-4 gap-2 text-center">
        {datos.map((d) => (
          <div key={d.etiqueta}>
            <dd className="text-2xl font-bold">{d.valor}</dd>
            <dt className="text-xs text-slate-300">{d.etiqueta}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-3 flex items-baseline justify-between border-t border-white/20 pt-3">
        <span className="text-sm text-slate-300">Total atendido</span>
        <span className="text-xl font-bold text-marca-cian">{formatearPesos(resumen.totalCop)}</span>
      </p>
      {resumen.sinMarcar > 0 && (
        <p className="mt-2 text-sm text-amber-200">
          {resumen.sinMarcar === 1
            ? 'Tienes 1 cita sin marcar. Márcala para que cuente en el total.'
            : `Tienes ${resumen.sinMarcar} citas sin marcar. Márcalas para que cuenten en el total.`}
        </p>
      )}
    </section>
  );
}
