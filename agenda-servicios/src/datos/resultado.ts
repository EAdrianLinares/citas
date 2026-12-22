/** Respuesta de la capa de datos: nunca lanza; la pantalla traduce `codigo` a un mensaje claro. */
import type { CodigoObtenido } from './errores';

export type Resultado<T> =
  | { ok: true; datos: T }
  /** `detalle` lleva datos para el mensaje, p. ej. { sugerencia } en ENLACE_EN_USO. */
  | { ok: false; codigo: CodigoObtenido; detalle?: Record<string, string> };
