import { mensajeDeError } from '../dominio/errores';

interface Props {
  /** Código de contracts/rpc.md; se traduce a un mensaje claro. */
  codigo?: string;
  /** Mensaje ya escrito, si no se usa un código. */
  mensaje?: string;
  datos?: Record<string, string>;
  onReintentar?: () => void;
}

/** Aviso de error que dice qué pasó y qué hacer (Principio I). */
export function MensajeError({ codigo, mensaje, datos, onReintentar }: Props) {
  const texto = mensaje ?? mensajeDeError(codigo ?? '', datos);
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
      <p>{texto}</p>
      {onReintentar && (
        <button
          type="button"
          onClick={onReintentar}
          className="mt-2 min-h-12 font-semibold text-red-800 underline underline-offset-4"
        >
          Intentar de nuevo
        </button>
      )}
    </div>
  );
}
