interface Props {
  texto?: string;
}

/** Indicador de carga liviano (sin imágenes ni librerías). */
export function Cargando({ texto = 'Cargando…' }: Props) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-8 text-slate-600">
      <span
        aria-hidden="true"
        className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-marca-azul"
      />
      <span>{texto}</span>
    </div>
  );
}
