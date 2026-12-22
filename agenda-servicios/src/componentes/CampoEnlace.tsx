/**
 * Campo del enlace público con revisión en vivo (FR-002, FR-003). Primero revisa el formato y la
 * lista de reservados sin red; si pasa, pregunta a la base si está libre y ofrece la sugerencia.
 */
import { useEffect, useState } from 'react';
import { ENLACE_MAXIMO, ENLACES_RESERVADOS, esEnlaceValido } from '../dominio/enlace';
import { enlaceDisponible } from '../datos/negocio';
import { Campo } from './Campo';

export type EstadoEnlace =
  | { tipo: 'vacio' }
  | { tipo: 'revisando' }
  | { tipo: 'propio' }
  | { tipo: 'disponible' }
  | { tipo: 'no_disponible'; mensaje: string; sugerencia?: string }
  | { tipo: 'error' };

/** Revisa `enlace` con una pausa de 400 ms entre teclas. `propio` = el enlace actual del negocio. */
export function useEstadoEnlace(enlace: string, propio?: string): EstadoEnlace {
  const [estado, setEstado] = useState<EstadoEnlace>({ tipo: 'vacio' });

  useEffect(() => {
    if (!enlace) return setEstado({ tipo: 'vacio' });
    if (enlace === propio) return setEstado({ tipo: 'propio' });
    if ((ENLACES_RESERVADOS as readonly string[]).includes(enlace)) {
      return setEstado({ tipo: 'no_disponible', mensaje: 'Ese enlace no se puede usar. Prueba con otro.' });
    }
    if (!esEnlaceValido(enlace)) {
      return setEstado({
        tipo: 'no_disponible',
        mensaje: `Usa solo letras sin tilde, números y guiones, de 3 a ${ENLACE_MAXIMO} caracteres.`,
      });
    }
    let vigente = true;
    setEstado({ tipo: 'revisando' });
    const espera = setTimeout(async () => {
      const r = await enlaceDisponible(enlace);
      if (!vigente) return;
      if (!r.ok) return setEstado({ tipo: 'error' });
      if (r.datos.disponible) return setEstado({ tipo: 'disponible' });
      setEstado({
        tipo: 'no_disponible',
        mensaje: r.datos.motivo === 'ENLACE_EN_USO' ? 'Ese enlace ya está en uso.' : 'Ese enlace no se puede usar.',
        sugerencia: r.datos.sugerencia,
      });
    }, 400);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [enlace, propio]);

  return estado;
}

interface Props {
  valor: string;
  onCambiar: (enlace: string) => void;
  estado: EstadoEnlace;
}

export function CampoEnlace({ valor, onCambiar, estado }: Props) {
  const dominio = typeof window === 'undefined' ? '' : window.location.host;
  const ayuda =
    estado.tipo === 'revisando'
      ? 'Revisando…'
      : estado.tipo === 'disponible'
        ? `✓ Disponible: ${dominio}/${valor}`
        : estado.tipo === 'propio'
          ? `Tu enlace actual: ${dominio}/${valor}`
          : estado.tipo === 'error'
            ? 'No pudimos revisar el enlace. Revisa tu conexión.'
            : `Tus clientes reservarán en ${dominio}/tu-enlace`;

  return (
    <div className="flex flex-col gap-2">
      <Campo
        etiqueta="Enlace de tu página"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={ENLACE_MAXIMO}
        value={valor}
        onChange={(e) => onCambiar(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
        ayuda={ayuda}
        error={estado.tipo === 'no_disponible' ? estado.mensaje : undefined}
      />
      {estado.tipo === 'no_disponible' && estado.sugerencia && (
        <button
          type="button"
          onClick={() => onCambiar(estado.sugerencia!)}
          className="min-h-12 self-start font-semibold text-marca-azul underline underline-offset-4"
        >
          Usar {estado.sugerencia}
        </button>
      )}
    </div>
  );
}
