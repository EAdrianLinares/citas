import { useSyncExternalStore } from 'react';
import { mensajeDeError } from '../dominio/errores';

function suscribir(avisar: () => void) {
  window.addEventListener('online', avisar);
  window.addEventListener('offline', avisar);
  return () => {
    window.removeEventListener('online', avisar);
    window.removeEventListener('offline', avisar);
  };
}

/** Franja fija que aparece cuando el celular se queda sin internet. */
export function SinConexion() {
  const enLinea = useSyncExternalStore(suscribir, () => navigator.onLine, () => true);
  if (enLinea) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-50 bg-marca-oscuro px-4 py-2 text-center text-sm text-white">
      {mensajeDeError('SIN_CONEXION')}
    </div>
  );
}
