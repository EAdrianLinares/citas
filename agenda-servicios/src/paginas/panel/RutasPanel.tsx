/**
 * Rutas del panel del profesional. Se cargan por separado (carga diferida) para que la página
 * pública del cliente sea liviana en celulares y conexiones lentas (Principio II).
 */
import { Route, Routes } from 'react-router';
import { Pendiente } from '../Pendiente';

export default function RutasPanel() {
  return (
    <Routes>
      <Route index element={<Pendiente titulo="Agenda" />} />
      <Route path="cita/:id" element={<Pendiente titulo="Detalle de la cita" />} />
      <Route path="servicios" element={<Pendiente titulo="Servicios" />} />
      <Route path="horario" element={<Pendiente titulo="Horario de atención" />} />
      <Route path="bloqueos" element={<Pendiente titulo="Bloqueos de tiempo" />} />
      <Route path="negocio" element={<Pendiente titulo="Mi negocio" />} />
    </Routes>
  );
}
