/**
 * Servicios del negocio (ruta /panel/servicios, US2-3, FR-005 a FR-007): lista
 * "Nombre · $30.000 · 30 min", crear, editar y desactivar. Un servicio no se borra: se desactiva,
 * así las citas que ya lo usan conservan sus datos.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { Boton } from '../../componentes/Boton';
import { Campo } from '../../componentes/Campo';
import { Cargando } from '../../componentes/Cargando';
import { MensajeError } from '../../componentes/MensajeError';
import { useNegocio } from '../../componentes/RutaProtegida';
import { formatearPesos } from '../../dominio/formato';
import { textoServicio, validarServicio, type CampoServicio } from '../../dominio/servicio';
import { crearServicio, editarServicio, listarServicios, type ServicioPanel } from '../../datos/panel';
import type { CodigoObtenido } from '../../datos/errores';
import { EncabezadoPanel } from './EncabezadoPanel';

type Carga = { tipo: 'cargando' } | { tipo: 'error'; codigo: CodigoObtenido } | { tipo: 'listo'; servicios: ServicioPanel[] };
/** null = cerrado; 'nuevo' = crear; o el servicio que se edita. */
type Edicion = null | 'nuevo' | ServicioPanel;

export default function PaginaServicios() {
  const [carga, setCarga] = useState<Carga>({ tipo: 'cargando' });
  const [intento, setIntento] = useState(0);
  const [edicion, setEdicion] = useState<Edicion>(null);

  useEffect(() => {
    let vigente = true;
    listarServicios().then((r) => {
      if (vigente) setCarga(r.ok ? { tipo: 'listo', servicios: r.datos } : { tipo: 'error', codigo: r.codigo });
    });
    return () => {
      vigente = false;
    };
  }, [intento]);

  const recargar = () => {
    setEdicion(null);
    setIntento((i) => i + 1);
  };

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <EncabezadoPanel titulo="Servicios" />

      {edicion !== null ? (
        <FormularioServicio
          key={edicion === 'nuevo' ? 'nuevo' : edicion.id}
          servicio={edicion === 'nuevo' ? null : edicion}
          onGuardado={recargar}
          onCancelar={() => setEdicion(null)}
        />
      ) : (
        <Boton onClick={() => setEdicion('nuevo')}>Agregar servicio</Boton>
      )}

      {carga.tipo === 'cargando' && <Cargando />}
      {carga.tipo === 'error' && <MensajeError codigo={carga.codigo} onReintentar={() => setIntento((i) => i + 1)} />}
      {carga.tipo === 'listo' && carga.servicios.length === 0 && (
        <p className="rounded-xl bg-slate-100 p-4 text-slate-700">
          Todavía no tienes servicios. Agrega al menos uno para que tus clientes puedan reservar.
        </p>
      )}
      {carga.tipo === 'listo' && carga.servicios.length > 0 && (
        <ul className="flex flex-col gap-2">
          {carga.servicios.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setEdicion(s)}
                className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-slate-200
                  bg-white p-4 text-left hover:border-marca-azul focus:outline-none focus-visible:ring-4
                  focus-visible:ring-marca-cian/60 ${s.activo ? '' : 'opacity-60'}`}
              >
                <span className="text-marca-oscuro">{textoServicio(s)}</span>
                {!s.activo && <span className="shrink-0 text-sm font-semibold text-slate-600">Desactivado</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function FormularioServicio({
  servicio,
  onGuardado,
  onCancelar,
}: {
  servicio: ServicioPanel | null;
  onGuardado: () => void;
  onCancelar: () => void;
}) {
  const negocio = useNegocio();
  const [nombre, setNombre] = useState(servicio?.nombre ?? '');
  const [precio, setPrecio] = useState(servicio ? formatearPesos(servicio.precioCop).replace('$', '') : '');
  const [duracion, setDuracion] = useState(servicio ? String(servicio.duracionMin) : '30');
  const [errores, setErrores] = useState<Partial<Record<CampoServicio, string>>>({});
  const [error, setError] = useState<CodigoObtenido | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar(activo: boolean, evento?: FormEvent) {
    evento?.preventDefault();
    if (guardando) return;
    const v = validarServicio({ nombre, precio, duracion });
    if (!v.ok) {
      setErrores(Object.fromEntries(v.errores.map((e) => [e.campo, e.mensaje])));
      return;
    }
    setErrores({});
    setError(null);
    setGuardando(true);
    const r = servicio
      ? await editarServicio(servicio.id, { ...v.datos, activo })
      : await crearServicio(negocio.id, v.datos);
    setGuardando(false);
    if (r.ok) onGuardado();
    else setError(r.codigo);
  }

  return (
    <form
      onSubmit={(e) => guardar(servicio?.activo ?? true, e)}
      noValidate
      className="flex flex-col gap-4 rounded-xl border border-slate-200 p-4"
    >
      <h2 className="font-semibold text-marca-oscuro">{servicio ? 'Editar servicio' : 'Nuevo servicio'}</h2>
      <Campo
        etiqueta="Nombre"
        maxLength={60}
        placeholder="Corte clásico"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        error={errores.nombre}
      />
      <Campo
        etiqueta="Precio en pesos"
        inputMode="numeric"
        placeholder="30.000"
        value={precio}
        onChange={(e) => setPrecio(e.target.value)}
        error={errores.precio}
      />
      <Campo
        etiqueta="Duración en minutos"
        inputMode="numeric"
        placeholder="30"
        value={duracion}
        onChange={(e) => setDuracion(e.target.value)}
        error={errores.duracion}
        ayuda="Entre 5 y 480 minutos."
      />
      {error && <MensajeError codigo={error} />}
      <Boton type="submit" cargando={guardando}>
        Guardar
      </Boton>
      {servicio && (
        <Boton variante={servicio.activo ? 'peligro' : 'secundario'} disabled={guardando} onClick={() => guardar(!servicio.activo)}>
          {servicio.activo ? 'Desactivar (ya no se podrá reservar)' : 'Volver a activar'}
        </Boton>
      )}
      <Boton variante="secundario" disabled={guardando} onClick={onCancelar}>
        Cancelar
      </Boton>
    </form>
  );
}
