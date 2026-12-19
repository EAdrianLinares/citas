/** Respuesta de la capa de datos: nunca lanza; la pantalla traduce `codigo` a un mensaje claro. */
import type { CodigoObtenido } from './errores';

export type Resultado<T> = { ok: true; datos: T } | { ok: false; codigo: CodigoObtenido };
