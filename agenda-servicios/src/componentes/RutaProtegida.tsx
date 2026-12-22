/**
 * Puerta del panel: sin sesión lleva a /entrar; con sesión pero sin negocio, a /registro; con
 * negocio, lo comparte con las pantallas del panel (contracts/rutas.md).
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { negocioDelUsuario, useSesion, type NegocioDelUsuario } from '../datos/sesion';
import type { CodigoObtenido } from '../datos/errores';
import { Cargando } from './Cargando';
import { MensajeError } from './MensajeError';

const NegocioContexto = createContext<{ negocio: NegocioDelUsuario; recargar: () => void } | null>(null);

/** Negocio del profesional con sesión. Solo dentro de <RutaProtegida>. */
export function useNegocio(): NegocioDelUsuario {
  const valor = useContext(NegocioContexto);
  if (!valor) throw new Error('useNegocio se usa fuera de RutaProtegida');
  return valor.negocio;
}

/** Vuelve a leer el negocio (p. ej. después de cambiar nombre o enlace). */
export function useRecargarNegocio(): () => void {
  const valor = useContext(NegocioContexto);
  if (!valor) throw new Error('useRecargarNegocio se usa fuera de RutaProtegida');
  return valor.recargar;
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
  // Cuenta sin negocio (p. ej. el registro se interrumpió): terminar de crearlo.
  if (!carga.negocio) return <Navigate to="/registro" replace />;
  return (
    <NegocioContexto.Provider value={{ negocio: carga.negocio, recargar: () => setIntento((i) => i + 1) }}>
      {children}
    </NegocioContexto.Provider>
  );
}
