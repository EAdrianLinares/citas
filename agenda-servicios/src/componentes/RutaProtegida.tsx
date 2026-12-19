/**
 * Puerta del panel: sin sesión lleva a /entrar; con sesión carga el negocio de la cuenta y lo
 * comparte con las pantallas del panel (contracts/rutas.md).
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { negocioDelUsuario, useSesion, type NegocioDelUsuario } from '../datos/sesion';
import type { CodigoObtenido } from '../datos/errores';
import { Cargando } from './Cargando';
import { MensajeError } from './MensajeError';

const NegocioContexto = createContext<NegocioDelUsuario | null>(null);

/** Negocio del profesional con sesión. Solo dentro de <RutaProtegida>. */
export function useNegocio(): NegocioDelUsuario {
  const negocio = useContext(NegocioContexto);
  if (!negocio) throw new Error('useNegocio se usa fuera de RutaProtegida');
  return negocio;
}

type Carga =
  | { tipo: 'cargando' }
  | { tipo: 'error'; codigo: CodigoObtenido }
  | { tipo: 'listo'; negocio: NegocioDelUsuario | null };

export function RutaProtegida({ children }: { children: ReactNode }) {
  const sesion = useSesion();
  const ubicacion = useLocation();
  const usuarioId = sesion?.user.id;
  const [carga, setCarga] = useState<Carga>({ tipo: 'cargando' });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!usuarioId) return;
    let vigente = true;
    setCarga({ tipo: 'cargando' });
    negocioDelUsuario().then((r) => {
      if (vigente) setCarga(r.ok ? { tipo: 'listo', negocio: r.datos } : { tipo: 'error', codigo: r.codigo });
    });
    return () => {
      vigente = false;
    };
  }, [usuarioId, intento]);

  if (sesion === undefined) return <Cargando />;
  if (sesion === null) {
    return <Navigate to="/entrar" replace state={{ desde: ubicacion.pathname + ubicacion.search }} />;
  }
  if (carga.tipo === 'cargando') return <Cargando />;
  if (carga.tipo === 'error') {
    return (
      <main className="mx-auto max-w-md p-4">
        <MensajeError codigo={carga.codigo} onReintentar={() => setIntento((i) => i + 1)} />
      </main>
    );
  }
  if (!carga.negocio) {
    // La fase 7 (T065) llevará a /registro para crear el negocio.
    return (
      <main className="mx-auto max-w-md p-4">
        <MensajeError mensaje="Tu cuenta todavía no tiene un negocio registrado." />
      </main>
    );
  }
  return <NegocioContexto.Provider value={carga.negocio}>{children}</NegocioContexto.Provider>;
}
