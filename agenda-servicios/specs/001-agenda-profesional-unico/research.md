# Investigación (Fase 0): Agenda de citas para un solo profesional

**Fecha**: 2026-12-08 | **Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)

No quedaron puntos "NEEDS CLARIFICATION" en el contexto técnico: el plan del usuario fija la pila.
Este documento registra las decisiones de diseño, por qué se tomaron y qué se descartó.

## R1. Garantía contra citas cruzadas y reservas simultáneas

- **Decision**: restricción de exclusión `EXCLUDE USING gist (profesional_id WITH =, rango WITH &&)
  WHERE (estado <> 'cancelada')` sobre `citas`, con la extensión `btree_gist`. La función
  `crear_reserva` captura el error `23P01` (exclusion_violation) y lo devuelve como
  `HORA_NO_DISPONIBLE`.
- **Rationale**: cumple el Principio III: la regla vive en la base de datos y funciona aunque la
  pantalla falle o dos clientes confirmen en el mismo milisegundo. Cubre cruces parciales
  (10:00–11:00 contra 10:30–11:00), no solo horas iguales.
- **Alternatives considered**: (a) revisar en la pantalla antes de guardar: no resiste
  concurrencia; (b) índice único por hora de inicio: no detecta cruces parciales; (c) bloqueo
  `SELECT … FOR UPDATE`: más complejo y aún necesita la regla final.

## R2. Bloqueos contra citas (dos tablas distintas)

- **Decision**: una restricción de exclusión no cruza tablas, así que se usa un candado de
  transacción por profesional (`pg_advisory_xact_lock(hashtext(profesional_id::text))`) tomado en
  `crear_reserva` y en un disparador `BEFORE INSERT OR UPDATE` de `bloqueos`. Bajo ese candado,
  la reserva verifica que no choca con bloqueos y el bloqueo verifica que no choca con citas
  activas (FR-010).
- **Rationale**: serializa solo las escrituras de un mismo profesional; es barato y sencillo.
- **Alternatives considered**: guardar bloqueos como "citas" especiales en la misma tabla:
  mezcla conceptos, complica RLS, resúmenes y la eliminación de datos personales.

## R3. Validación duplicada: TypeScript (mostrar) y SQL (guardar)

- **Decision**: el cálculo de horas disponibles es una función pura en TypeScript
  (`calcularHorasDisponibles`) que usa la página pública. `crear_reserva` vuelve a validar en SQL
  las mismas reglas: servicio activo, hora alineada a la cuadrícula de 30 min desde el inicio del
  rango, servicio completo dentro de un rango de atención, sin bloqueos, no pasada, dentro de 30
  días y límite de 2 citas por WhatsApp.
- **Rationale**: la pantalla necesita calcular rápido y sin viajes extra; la base de datos es la
  última defensa (Principio III). Las dos implementaciones se prueban contra los mismos casos de
  aceptación (unitarios en TS, de integración en SQL), lo que detecta si se desalinean.
- **Alternatives considered**: calcular las horas en SQL y enviarlas listas: una sola fuente de
  verdad, pero la lógica de negocio quedaría en PL/pgSQL, más difícil de probar primero con Vitest
  como pide el Principio V.

## R4. Zona horaria y fechas

- **Decision**: momentos guardados como `timestamptz`/`tstzrange`. En SQL las fechas locales se
  calculan con `AT TIME ZONE 'America/Bogota'`. En TypeScript se usan `date-fns` y `@date-fns/tz`
  (`TZDate` con `America/Bogota`). La hora "actual" la entrega el servidor (`ahora` en la
  respuesta de disponibilidad) para no depender del reloj del celular.
- **Rationale**: Colombia no tiene horario de verano (UTC−5 todo el año), pero se usa el nombre
  de zona para no codificar desfases a mano. Usar la hora del servidor evita que un celular con la
  hora mal puesta vea horas pasadas (caso 6).
- **Alternatives considered**: `Intl` nativo sin librerías: posible, pero más código propio y
  propenso a errores; Luxon/Day.js: más pesados o con plugins de zona menos claros.

## R5. Horario semanal con varios rangos por día

- **Decision**: tabla `horario_semanal` con una fila por rango (`dia_semana` 0–6, 0 = domingo,
  igual que `getDay()` y `extract(dow)`), y un tipo de rango propio
  `CREATE TYPE timerange AS RANGE (subtype = time)` con exclusión para impedir rangos cruzados del
  mismo día. Un día sin filas = cerrado.
- **Rationale**: soporta mañana y tarde (FR-008) y la base de datos impide rangos encimados.
- **Alternatives considered**: columnas `apertura/cierre` por día: no soporta dos rangos;
  JSON por día: la base no puede validar cruces.

## R6. Datos del cliente: en la cita, sin tabla de clientes

- **Decision**: siguiendo el plan del usuario, nombre, WhatsApp (normalizado a `57` + 10 dígitos)
  y fecha de aceptación del aviso de privacidad se guardan en cada cita. Borrar datos = poner esos
  campos en `NULL` y marcar `datos_borrados_en`; la cita conserva precio, servicio y estado.
- **Rationale**: es el modelo más simple que cumple FR-031 a FR-033: el límite de 2 citas y el
  borrado se calculan agrupando por (`negocio_id`, `cliente_whatsapp`).
- **Alternatives considered**: tabla `clientes` aparte: útil cuando haya historial de clientes o
  varios profesionales; se puede extraer después sin perder datos.

## R7. Borrado automático a los 6 meses (FR-032)

- **Decision**: función `purgar_datos_vencidos()` que borra los datos personales de cada
  (negocio, WhatsApp) cuya última cita terminó hace más de 6 meses; se programa a diario con la
  extensión `pg_cron` (incluida en Supabase gratis) a las 3:00 a. m. de Colombia (08:00 UTC).
- **Rationale**: sin servidores ni servicios extra (Principio VI).
- **Riesgo**: un proyecto gratis de Supabase se pausa tras una semana sin uso; mientras esté
  pausado no corre el borrado, pero tampoco hay acceso a los datos. Al reactivarse, la siguiente
  ejecución borra todo lo vencido.

## R8. Acceso del cliente sin cuenta

- **Decision**: el rol anónimo no tiene permisos sobre ninguna tabla. Solo puede ejecutar tres
  funciones `SECURITY DEFINER` con `search_path` fijo: `negocio_publico`,
  `disponibilidad_publica` (rangos de atención, bloqueos y rangos ocupados del día, sin nombres
  ni teléfonos) y `crear_reserva`. Ver [contracts/rpc.md](./contracts/rpc.md).
- **Rationale**: cumple el Principio III y la Ley 1581: un visitante nunca puede leer datos de
  otros clientes.
- **Alternatives considered**: políticas RLS de lectura pública sobre `servicios`/`negocios`:
  expondría columnas internas (`dueno_id`) y sería fácil filtrar de más por error.

## R9. Reintentos sin duplicados

- **Decision**: la pantalla genera un `solicitud_id` (UUID) por intento de reserva; `citas` lo
  guarda con restricción única. Si llega dos veces (conexión lenta, doble toque), la función
  devuelve la cita ya creada en vez de fallar.
- **Rationale**: cubre el caso límite "conexión lenta o caída al confirmar" sin confundir al
  cliente con un "hora no disponible" causado por su propia reserva.

## R10. Permisos del profesional

- **Decision**: RLS en todas las tablas con la condición "el negocio de la fila pertenece a
  `auth.uid()`". Para `citas`, el profesional solo tiene `SELECT` y
  `UPDATE (estado)` por permiso de columna: no puede crear citas ni editar datos del cliente
  directamente; el borrado va por la función `borrar_datos_cliente`.
- **Rationale**: mínimo privilegio; las reservas solo nacen por `crear_reserva`, que valida todo.

## R11. Enlace público y rutas

- **Decision**: el enlace se genera en TypeScript (`crearEnlace`: minúsculas, sin tildes,
  guiones, 3–50 caracteres) y la base lo valida con `CHECK` + `UNIQUE`. Las rutas propias de la
  app (`entrar`, `registro`, `recuperar`, `panel`, `privacidad`, `api`, `admin`, `ayuda`) son
  enlaces reservados que no se pueden usar como negocio. La lista vive en la tabla
  `enlaces_reservados` y un disparador sobre `negocios` la aplica al crear **y al editar** el
  enlace; TypeScript tiene una copia para avisar al instante, y una prueba verifica que coincidan.
- **Rationale**: `/:enlace` comparte espacio con las rutas de la app; sin la lista de reservados
  un negocio llamado "Panel" rompería la navegación. Revisarla solo en `crear_negocio` dejaba
  pasar el caso de editar el enlace directamente en la tabla.

## R11b. Registro sin confirmación de correo (piloto)

- **Decision**: en Supabase Auth se desactiva "Confirm email". El registro abre sesión de
  inmediato y llama a `crear_negocio` en el mismo paso. El formulario pide el correo dos veces.
- **Rationale**: es el flujo más simple y no gasta el límite de correos del plan gratis; la
  recuperación de contraseña sigue funcionando si el correo está bien escrito.
- **Alternatives considered**: con confirmación, el negocio tendría que crearse en el primer
  inicio de sesión guardando nombre y enlace en el navegador; más pasos y un correo por registro.

## R11c. Permisos por defecto de Supabase

- **Decision**: una migración temprana revoca a `anon` y `authenticated` los permisos por defecto
  sobre tablas y funciones del esquema `public` (también los futuros con
  `ALTER DEFAULT PRIVILEGES`). Cada tabla define sus políticas y permisos en su propia migración y
  cada función recibe `GRANT EXECUTE` solo para los roles de [contracts/rpc.md](./contracts/rpc.md).
- **Rationale**: Supabase permite por defecto que cualquiera ejecute las funciones del esquema
  público; sin revocarlo, un visitante podría llamar funciones internas como
  `purgar_datos_vencidos`.

## R12. Dependencias (Principio VI)

| Dependencia | Para qué | Por qué no algo más simple |
|-------------|----------|---------------------------|
| react, react-dom, react-router | Interfaz y rutas `/:enlace`, `/panel/...` | Fijado por la constitución y el plan |
| @supabase/supabase-js | Autenticación y llamadas a la base | Cliente oficial; sin él habría que reimplementar auth |
| date-fns, @date-fns/tz | Fechas en America/Bogota | Ver R4 |
| tailwindcss, @tailwindcss/vite | Estilos primero para celular con la paleta de marca | Evita escribir y mantener CSS propio para cada pantalla |
| vitest (dev) | Pruebas | Fijado por la constitución |
| supabase CLI (dev, vía npx) | Base local para pruebas y migraciones SQL | Necesaria para probar el caso 5 contra una base real |
| @vitejs/plugin-react (dev) | Compilar JSX/React en Vite | Complemento oficial y estándar de Vite para React |
| pg (dev) | Pruebas de BD: preparar datos y revisar permisos en el catálogo | Evita usar la llave de administrador de Supabase en las pruebas; solo crea y borra usuarios de prueba @test.local en el proyecto en la nube |

Se descartan: librerías de formularios y validación (zod, react-hook-form), manejo de estado
(redux, react-query) y librerías de componentes: los formularios son pocos y pequeños. Tampoco se
agrega Testing Library: todos los casos de aceptación se prueban con funciones puras o contra la
base de datos (ver mapa de pruebas en [plan.md](./plan.md)).

## R13. Riesgos de los planes gratuitos

- **Vercel Hobby es para uso personal y no comercial** según sus términos. **Decidido**
  (constitución 1.1.0): se usa durante el piloto sin cobro; antes del primer cobro se pasa a
  Vercel Pro o a un hosting estático gratis que permita uso comercial, con su enmienda. La app es
  un sitio estático que se puede mover sin reescribirse.
- **Correos de Supabase Auth**: el servidor de correo incluido tiene un límite bajo de envíos por
  hora. Con el registro sin confirmación (R11b) solo se gastan en recuperación de contraseña;
  con más negocios hará falta un SMTP propio.
- **Pausa por inactividad** de Supabase gratis (ver R7).
