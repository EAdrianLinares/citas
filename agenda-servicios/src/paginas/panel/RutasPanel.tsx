/**
 * Rutas del panel del profesional. Se cargan por separado (carga diferida) para que la página
 * pública del cliente sea liviana en celulares y conexiones lentas (Principio II).
 * Todas exigen sesión (RutaProtegida).
 */
import { Route, Routes } from 'react-router';
import { RutaProtegida } from '../../componentes/RutaProtegida';
import { Pendiente } from '../Pendiente';
import PaginaAgenda from './PaginaAgenda';
import PaginaCita from './PaginaCita';

export default function RutasPanel() {
  return (
    <RutaProtegida>
      <Routes>
        <Route index element={<PaginaAgenda />} />
        <Route path="cita/:id" element={<PaginaCita />} />
        <Route path="servicios" element={<Pendiente titulo="Servicios" />} />
        <Route path="horario" element={<Pendiente titulo="Horario de atención" />} />
        <Route path="bloqueos" element={<Pendiente titulo="Bloqueos de tiempo" />} />
        <Route path="negocio" element={<Pendiente titulo="Mi negocio" />} />
      </Routes>
    </RutaProtegida>
  );
}
