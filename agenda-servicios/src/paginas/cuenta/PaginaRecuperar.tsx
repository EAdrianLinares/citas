/**
 * Recuperar contraseña (ruta /recuperar, FR-001): pedir el correo y, al volver por el enlace del
 * correo, fijar la contraseña nueva. No revela si el correo tiene cuenta.
 */
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Boton } from '../../componentes/Boton';
import { Campo } from '../../componentes/Campo';
import { MensajeError } from '../../componentes/MensajeError';
import { mensajeDeError } from '../../dominio/errores';
import { cambiarClave, pedirRecuperacion, useRecuperacionActiva } from '../../datos/sesion';

const CLAVE_MINIMA = 6;

export default function PaginaRecuperar() {
  const recuperando = useRecuperacionActiva();
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4">
      {recuperando ? <NuevaClave /> : <PedirCorreo />}
    </main>
  );
}

function PedirCorreo() {
  const [correo, setCorreo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  async function pedir(evento: FormEvent) {
    evento.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      setError('Escribe el correo con el que creaste tu cuenta.');
      return;
    }
    setError(null);
    setEnviando(true);
    const r = await pedirRecuperacion(correo);
    setEnviando(false);
    if (r.ok) setEnviado(true);
    else setError(mensajeDeError(r.codigo));
  }

  if (enviado) {
    return (
      <>
        <h1 className="text-2xl font-bold text-marca-oscuro">Revisa tu correo</h1>
        <p className="text-slate-700">
          Si <strong>{correo.trim()}</strong> tiene una cuenta, te llegará un correo con un enlace para crear una contraseña
          nueva. Revisa también la carpeta de spam.
        </p>
        <Link to="/entrar" className="min-h-12 py-3 text-center font-semibold text-marca-azul underline underline-offset-4">
          Volver a entrar
        </Link>
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-marca-oscuro">Recuperar contraseña</h1>
      <p className="text-slate-600">Te enviaremos un enlace para crear una contraseña nueva.</p>
      <form onSubmit={pedir} noValidate className="flex flex-col gap-4">
        <Campo
          etiqueta="Correo"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
        />
        {error && <MensajeError mensaje={error} />}
        <Boton type="submit" cargando={enviando}>
          Enviar enlace
        </Boton>
      </form>
      <Link to="/entrar" className="min-h-12 py-3 text-center font-semibold text-marca-azul underline underline-offset-4">
        Volver a entrar
      </Link>
    </>
  );
}

function NuevaClave() {
  const navegar = useNavigate();
  const [clave, setClave] = useState('');
  const [clave2, setClave2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    if (clave.length < CLAVE_MINIMA) return setError(`La contraseña debe tener al menos ${CLAVE_MINIMA} caracteres.`);
    if (clave !== clave2) return setError('Las dos contraseñas no coinciden.');
    setError(null);
    setEnviando(true);
    const r = await cambiarClave(clave);
    setEnviando(false);
    if (r.ok) navegar('/panel', { replace: true });
    else setError(mensajeDeError(r.codigo));
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-marca-oscuro">Crea tu contraseña nueva</h1>
      <form onSubmit={guardar} noValidate className="flex flex-col gap-4">
        <Campo
          etiqueta="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          ayuda={`Mínimo ${CLAVE_MINIMA} caracteres.`}
        />
        <Campo
          etiqueta="Escríbela otra vez"
          type="password"
          autoComplete="new-password"
          value={clave2}
          onChange={(e) => setClave2(e.target.value)}
        />
        {error && <MensajeError mensaje={error} />}
        <Boton type="submit" cargando={enviando}>
          Guardar y entrar
        </Boton>
      </form>
    </>
  );
}
