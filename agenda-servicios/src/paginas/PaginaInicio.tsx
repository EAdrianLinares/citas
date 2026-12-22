/** Inicio (ruta /, US2): presentación corta con "Crear mi agenda" y "Entrar". */
import { Link } from 'react-router';
import { useSesion } from '../datos/sesion';

const BOTON = 'flex min-h-12 items-center justify-center rounded-xl px-4 py-3 text-base font-semibold';

export default function PaginaInicio() {
  const sesion = useSesion();
  return (
    <div className="flex min-h-dvh flex-col bg-marca-oscuro text-white">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-6">
        <div>
          <p className="font-semibold text-marca-cian">Negocio al Clic</p>
          <h1 className="mt-2 text-3xl font-bold leading-tight">Tu agenda de citas, sin cuaderno y sin turnos cruzados</h1>
        </div>
        <ul className="flex flex-col gap-2 text-slate-200">
          <li>✓ Tus clientes reservan solos desde un enlace</li>
          <li>✓ Solo ven las horas que de verdad tienes libres</li>
          <li>✓ Confirmas y recuerdas por WhatsApp con un toque</li>
          <li>✓ Gratis para un profesional</li>
        </ul>
        <div className="flex flex-col gap-3">
          {sesion ? (
            <Link to="/panel" className={`${BOTON} bg-marca-azul text-white`}>
              Ir a mi agenda
            </Link>
          ) : (
            <>
              <Link to="/registro" className={`${BOTON} bg-marca-azul text-white`}>
                Crear mi agenda
              </Link>
              <Link to="/entrar" className={`${BOTON} border border-white/40 text-white`}>
                Entrar
              </Link>
            </>
          )}
        </div>
      </main>
      <footer className="py-4 text-center text-sm text-slate-400">
        <Link to="/privacidad" className="underline underline-offset-4">
          Aviso de privacidad
        </Link>
      </footer>
    </div>
  );
}
