/** Iniciar sesión del profesional con correo y contraseña (ruta /entrar). */
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { Boton } from '../../componentes/Boton';
import { Campo } from '../../componentes/Campo';
import { Cargando } from '../../componentes/Cargando';
import { MensajeError } from '../../componentes/MensajeError';
import { iniciarSesion, useSesion } from '../../datos/sesion';
import type { CodigoObtenido } from '../../datos/errores';

export default function PaginaEntrar() {
  const sesion = useSesion();
  const navegar = useNavigate();
  const desde = (useLocation().state as { desde?: string } | null)?.desde ?? '/panel';
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [faltantes, setFaltantes] = useState<{ correo?: string; clave?: string }>({});
  const [error, setError] = useState<CodigoObtenido | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (sesion === undefined) return <Cargando />;
  if (sesion && !enviando) return <Navigate to={desde} replace />;

  async function entrar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    const nuevosFaltantes = {
      correo: correo.trim() ? undefined : 'Escribe tu correo.',
      clave: clave ? undefined : 'Escribe tu contraseña.',
    };
    setFaltantes(nuevosFaltantes);
    if (nuevosFaltantes.correo || nuevosFaltantes.clave) return;

    setError(null);
    setEnviando(true);
    const r = await iniciarSesion(correo, clave);
    if (r.ok) {
      navegar(desde, { replace: true });
    } else {
      setEnviando(false);
      setError(r.codigo);
    }
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold text-marca-oscuro">Entrar a mi agenda</h1>
      <form onSubmit={entrar} noValidate className="flex flex-col gap-4">
        <Campo
          etiqueta="Correo"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          error={faltantes.correo}
        />
        <Campo
          etiqueta="Contraseña"
          type="password"
          autoComplete="current-password"
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          error={faltantes.clave}
        />
        {error && <MensajeError codigo={error} />}
        <Boton type="submit" cargando={enviando}>
          Entrar
        </Boton>
      </form>
      <div className="flex flex-col items-center gap-1 text-center">
        <Link to="/recuperar" className="py-3 font-semibold text-marca-azul underline underline-offset-4">
          Olvidé mi contraseña
        </Link>
        <p className="text-slate-600">
          ¿No tienes cuenta?{' '}
          <Link to="/registro" className="font-semibold text-marca-azul underline underline-offset-4">
            Crear mi agenda
          </Link>
        </p>
      </div>
    </main>
  );
}
