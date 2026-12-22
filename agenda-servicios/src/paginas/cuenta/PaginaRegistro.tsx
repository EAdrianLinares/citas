/**
 * Registro (ruta /registro, US2-1, US2-2, FR-001 a FR-003): correo dos veces, contraseña, nombre
 * del negocio y enlace sugerido editable con disponibilidad en vivo. Sin confirmación de correo la
 * sesión se abre de inmediato y se crea el negocio en el mismo paso (research.md R11b).
 * Si la cuenta ya existe pero no tiene negocio, solo pide los datos del negocio.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { Boton } from '../../componentes/Boton';
import { Campo } from '../../componentes/Campo';
import { CampoEnlace, useEstadoEnlace } from '../../componentes/CampoEnlace';
import { Cargando } from '../../componentes/Cargando';
import { MensajeError } from '../../componentes/MensajeError';
import { crearEnlace, esEnlaceValido } from '../../dominio/enlace';
import { mensajeDeError } from '../../dominio/errores';
import { crearNegocio } from '../../datos/negocio';
import { negocioDelUsuario, registrarCuenta, useSesion } from '../../datos/sesion';

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CLAVE_MINIMA = 6;

type Errores = Partial<Record<'correo' | 'correo2' | 'clave' | 'nombre', string>>;

export default function PaginaRegistro() {
  const sesion = useSesion();
  const navegar = useNavigate();
  const [tieneNegocio, setTieneNegocio] = useState<boolean | undefined>(undefined);

  const [correo, setCorreo] = useState('');
  const [correo2, setCorreo2] = useState('');
  const [clave, setClave] = useState('');
  const [nombre, setNombre] = useState('');
  const [enlace, setEnlace] = useState('');
  const [enlaceEditado, setEnlaceEditado] = useState(false);
  const estadoEnlace = useEstadoEnlace(enlace);

  const [errores, setErrores] = useState<Errores>({});
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [revisaCorreo, setRevisaCorreo] = useState(false);

  // Con sesión: ¿ya tiene negocio? (entonces no hay nada que registrar).
  useEffect(() => {
    if (!sesion) return;
    negocioDelUsuario().then((r) => setTieneNegocio(r.ok ? r.datos !== null : false));
  }, [sesion]);

  if (sesion === undefined || (sesion && tieneNegocio === undefined)) return <Cargando />;
  if (sesion && tieneNegocio && !enviando) return <Navigate to="/panel" replace />;

  const conCuenta = sesion !== null;

  function cambiarNombre(valor: string) {
    setNombre(valor);
    if (!enlaceEditado) setEnlace(crearEnlace(valor));
  }

  async function registrar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    setMensaje(null);

    const nuevos: Errores = {};
    if (!conCuenta) {
      if (!CORREO.test(correo.trim())) nuevos.correo = 'Escribe un correo válido. Ejemplo: nombre@gmail.com.';
      else if (correo.trim().toLowerCase() !== correo2.trim().toLowerCase()) nuevos.correo2 = 'Los dos correos no coinciden.';
      if (clave.length < CLAVE_MINIMA) nuevos.clave = `La contraseña debe tener al menos ${CLAVE_MINIMA} caracteres.`;
    }
    if (nombre.trim().length < 2) nuevos.nombre = 'Escribe el nombre de tu negocio.';
    setErrores(nuevos);
    const enlaceListo = esEnlaceValido(enlace) && estadoEnlace.tipo === 'disponible';
    if (Object.keys(nuevos).length > 0) return;
    if (!enlaceListo) {
      setMensaje(
        estadoEnlace.tipo === 'revisando' ? 'Espera un momento: estamos revisando el enlace.' : 'Elige un enlace disponible.',
      );
      return;
    }

    setEnviando(true);
    if (!conCuenta) {
      const cuenta = await registrarCuenta(correo, clave);
      if (!cuenta.ok) {
        setEnviando(false);
        setMensaje(mensajeDeError(cuenta.codigo));
        return;
      }
      if (!cuenta.datos.sesionAbierta) {
        // "Confirm email" activado en Supabase: el negocio se crea al entrar por primera vez.
        setEnviando(false);
        setRevisaCorreo(true);
        return;
      }
    }

    const negocio = await crearNegocio(nombre.trim(), enlace);
    if (negocio.ok) {
      navegar('/panel', { replace: true });
      return;
    }
    setEnviando(false);
    if (negocio.codigo === 'YA_TIENE_NEGOCIO') {
      navegar('/panel', { replace: true });
      return;
    }
    if (negocio.codigo === 'ENLACE_EN_USO' && negocio.detalle?.sugerencia) setEnlace(negocio.detalle.sugerencia);
    setMensaje(mensajeDeError(negocio.codigo, negocio.detalle));
  }

  if (revisaCorreo) {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-4 p-4">
        <h1 className="text-2xl font-bold text-marca-oscuro">Revisa tu correo</h1>
        <p className="text-slate-700">
          Te enviamos un correo a <strong>{correo.trim()}</strong> para confirmar tu cuenta. Ábrelo y luego entra con tu
          correo y contraseña para terminar de crear tu negocio.
        </p>
        <Link to="/entrar" className="min-h-12 py-3 text-center font-semibold text-marca-azul underline underline-offset-4">
          Ir a entrar
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold text-marca-oscuro">{conCuenta ? 'Crea tu negocio' : 'Crear mi agenda'}</h1>
      <p className="text-slate-600">
        {conCuenta
          ? 'Tu cuenta ya existe. Solo falta el nombre y el enlace de tu negocio.'
          : 'Gratis. En dos minutos tienes tu página para recibir reservas.'}
      </p>

      <form onSubmit={registrar} noValidate className="flex flex-col gap-4">
        {!conCuenta && (
          <>
            <Campo
              etiqueta="Correo"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              error={errores.correo}
            />
            <Campo
              etiqueta="Escribe otra vez tu correo"
              type="email"
              inputMode="email"
              autoComplete="off"
              onPaste={(e) => e.preventDefault()}
              value={correo2}
              onChange={(e) => setCorreo2(e.target.value)}
              error={errores.correo2}
              ayuda="Así evitamos errores: con este correo recuperas tu contraseña."
            />
            <Campo
              etiqueta="Contraseña"
              type="password"
              autoComplete="new-password"
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              error={errores.clave}
              ayuda={`Mínimo ${CLAVE_MINIMA} caracteres.`}
            />
          </>
        )}
        <Campo
          etiqueta="Nombre de tu negocio"
          autoComplete="organization"
          maxLength={80}
          placeholder="Barbería El Parche"
          value={nombre}
          onChange={(e) => cambiarNombre(e.target.value)}
          error={errores.nombre}
        />
        <CampoEnlace
          valor={enlace}
          estado={estadoEnlace}
          onCambiar={(valor) => {
            setEnlace(valor);
            setEnlaceEditado(true);
          }}
        />

        {mensaje && <MensajeError mensaje={mensaje} />}

        <Boton type="submit" cargando={enviando}>
          {conCuenta ? 'Crear mi negocio' : 'Crear mi agenda'}
        </Boton>
      </form>

      {!conCuenta && (
        <p className="text-center text-slate-600">
          ¿Ya tienes cuenta?{' '}
          <Link to="/entrar" className="font-semibold text-marca-azul underline underline-offset-4">
            Entrar
          </Link>
        </p>
      )}
    </main>
  );
}
