/** Encabezado de las pantallas internas del panel, con regreso a la agenda. */
import { Link } from 'react-router';

export function EncabezadoPanel({ titulo }: { titulo: string }) {
  return (
    <header className="flex flex-col gap-1">
      <Link to="/panel" className="-ml-1 min-h-12 self-start px-1 py-3 font-semibold text-marca-azul">
        ‹ Agenda
      </Link>
      <h1 className="text-2xl font-bold text-marca-oscuro">{titulo}</h1>
    </header>
  );
}

/** Accesos a la configuración, debajo del encabezado de la agenda. */
export function MenuPanel() {
  const opciones = [
    { a: '/panel/servicios', texto: 'Servicios' },
    { a: '/panel/horario', texto: 'Horario' },
    { a: '/panel/bloqueos', texto: 'Bloqueos' },
    { a: '/panel/negocio', texto: 'Mi negocio' },
  ];
  return (
    <nav aria-label="Configuración" className="flex flex-wrap gap-2">
      {opciones.map((o) => (
        <Link
          key={o.a}
          to={o.a}
          className="flex min-h-12 items-center rounded-full border border-slate-300 bg-white px-4 text-sm
            font-semibold text-marca-oscuro hover:border-marca-azul"
        >
          {o.texto}
        </Link>
      ))}
    </nav>
  );
}
