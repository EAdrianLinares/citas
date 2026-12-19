/** Mensaje final de la reserva (US1-7, FR-022). */
import { Boton } from '../../componentes/Boton';
import { formatearPesos } from '../../dominio/formato';
import { mensajeConfirmacion } from '../../dominio/reserva';
import type { ReservaCreada } from '../../datos/publico';

interface Props {
  reserva: ReservaCreada;
  onOtraReserva: () => void;
}

export function ConfirmacionReserva({ reserva, onOtraReserva }: Props) {
  return (
    <section aria-live="polite" className="flex flex-col gap-4">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
        <h2 className="text-xl font-bold">Tu cita quedó reservada</h2>
        <p className="mt-2">{mensajeConfirmacion(reserva)}</p>
        <p className="mt-1 text-emerald-800">Valor: {formatearPesos(reserva.precioCop)}</p>
      </div>
      <p className="text-slate-700">
        Si necesitas cambiarla o cancelarla, escríbele al negocio por WhatsApp.
      </p>
      <Boton variante="secundario" onClick={onOtraReserva}>
        Reservar otra cita
      </Boton>
    </section>
  );
}
