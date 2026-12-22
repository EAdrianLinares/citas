/** Rutas de la app (specs/001-agenda-profesional-unico/contracts/rutas.md). */
import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { Cargando } from './componentes/Cargando';
import { SinConexion } from './componentes/SinConexion';
import PaginaNegocio from './paginas/publico/PaginaNegocio';
import PaginaPrivacidad from './paginas/publico/PaginaPrivacidad';

const RutasPanel = lazy(() => import('./paginas/panel/RutasPanel'));
const PaginaEntrar = lazy(() => import('./paginas/cuenta/PaginaEntrar'));
const PaginaRegistro = lazy(() => import('./paginas/cuenta/PaginaRegistro'));
const PaginaRecuperar = lazy(() => import('./paginas/cuenta/PaginaRecuperar'));
const PaginaInicio = lazy(() => import('./paginas/PaginaInicio'));

export default function App() {
  return (
    <>
      <SinConexion />
      <Suspense fallback={<Cargando />}>
        <Routes>
          <Route path="/" element={<PaginaInicio />} />
          <Route path="/registro" element={<PaginaRegistro />} />
          <Route path="/entrar" element={<PaginaEntrar />} />
          <Route path="/recuperar" element={<PaginaRecuperar />} />
          <Route path="/privacidad" element={<PaginaPrivacidad />} />
          <Route path="/panel/*" element={<RutasPanel />} />
          <Route path="/:enlace" element={<PaginaNegocio />} />
        </Routes>
      </Suspense>
    </>
  );
}
