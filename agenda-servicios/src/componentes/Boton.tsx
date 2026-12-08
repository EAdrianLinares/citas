import type { ButtonHTMLAttributes } from 'react';

type Variante = 'principal' | 'secundario' | 'peligro';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  cargando?: boolean;
}

const ESTILOS: Record<Variante, string> = {
  principal: 'bg-marca-azul text-white hover:bg-blue-700 active:bg-blue-800',
  secundario: 'bg-white text-marca-oscuro border border-slate-300 hover:bg-slate-100',
  peligro: 'bg-white text-red-700 border border-red-300 hover:bg-red-50',
};

/** Botón grande, fácil de tocar con el dedo (mínimo 48 px de alto). */
export function Boton({ variante = 'principal', cargando = false, disabled, className = '', children, ...resto }: Props) {
  return (
    <button
      type="button"
      {...resto}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      className={`min-h-12 w-full rounded-xl px-4 py-3 text-base font-semibold transition-colors
        focus:outline-none focus-visible:ring-4 focus-visible:ring-marca-cian/60
        disabled:cursor-not-allowed disabled:opacity-60 ${ESTILOS[variante]} ${className}`}
    >
      {cargando ? 'Un momento…' : children}
    </button>
  );
}
