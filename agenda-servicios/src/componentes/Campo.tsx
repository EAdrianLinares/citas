import { useId, type InputHTMLAttributes } from 'react';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  etiqueta: string;
  ayuda?: string;
  error?: string;
}

/** Campo de texto con etiqueta visible, ayuda y mensaje de error que dice qué corregir. */
export function Campo({ etiqueta, ayuda, error, className = '', ...resto }: Props) {
  const id = useId();
  const idAyuda = `${id}-ayuda`;
  const idError = `${id}-error`;
  const describe = [ayuda && idAyuda, error && idError].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium text-marca-oscuro">
        {etiqueta}
      </label>
      <input
        id={id}
        {...resto}
        aria-invalid={error ? true : undefined}
        aria-describedby={describe}
        className={`min-h-12 rounded-xl border bg-white px-3 text-base text-marca-oscuro
          focus:outline-none focus:ring-4 focus:ring-marca-cian/50
          ${error ? 'border-red-500' : 'border-slate-300 focus:border-marca-azul'}`}
      />
      {ayuda && !error && (
        <p id={idAyuda} className="text-sm text-slate-600">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={idError} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
