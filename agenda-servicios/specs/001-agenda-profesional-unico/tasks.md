---

description: "Lista de tareas de la especificación 001: agenda para un solo profesional"
---

# Tasks: Agenda de citas para un solo profesional (versión gratis)

**Input**: Design documents from `/specs/001-agenda-profesional-unico/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: SÍ. La constitución (Principio V) y el usuario piden pruebas primero: en cada fase las
tareas de prueba van antes del código y deben **fallar** antes de implementar. El mapa
escenario → prueba está en [plan.md](./plan.md).

**Organization**: el orden de fases sigue lo pedido por el usuario (preparar → horas disponibles →
página pública → agenda → WhatsApp y resumen). Después vienen las historias que el usuario no
listó pero la spec exige: registro y configuración (US2) y bloqueos (US4). Hasta que exista US2,
las fases 4 a 6 se prueban con los datos de `supabase/seed.sql`.

Cada tarea está pensada para terminarse en una sesión corta (≈ 30–90 min).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: se puede hacer en paralelo (archivos distintos, sin depender de tareas pendientes)
- **[Story]**: historia de la spec (US1 … US6)
- Rutas relativas a la raíz del repositorio (proyecto único, ver plan.md)

---

## Phase 1: Setup (preparar el proyecto)

**Purpose**: proyecto que compila, corre pruebas vacías y tiene la configuración de Supabase.

- [X] T001 Crear el proyecto Vite + React + TypeScript (modo estricto) en la raíz: `package.json`, `tsconfig.json`, `index.html` con `lang="es-CO"`, `src/main.tsx`, `src/App.tsx` mínimo
- [X] T002 Instalar dependencias de [research.md](./research.md) R12 (react-router, @supabase/supabase-js, date-fns, @date-fns/tz, tailwindcss, @tailwindcss/vite; vitest como dev) en `package.json`
- [X] T003 [P] Configurar Tailwind 4 con los colores de marca `#0F172A`, `#2563EB`, `#22D3EE` como tokens `marca-*` y tipografía base para celular en `src/index.css` y `vite.config.ts`
- [X] T004 [P] Configurar Vitest con dos proyectos: `unidad` (`src/**/*.test.ts`, con `TZ=Europe/Madrid` para probar que no depende de la zona del equipo) y `bd` (`tests/bd/**/*.test.ts`, en serie); scripts `test` y `test:bd` en `vitest.config.ts` y `package.json`
- [X] T005 [P] Inicializar la configuración de Supabase con `npx supabase init` (`supabase/config.jsonc` en la versión actual de la CLI, con `enable_confirmations: false` en `auth.email`, ver research.md R11b) y crear `.env.example` con `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` (solo pruebas)
- [X] T006 [P] Crear `vercel.json` con reescritura de todas las rutas a `index.html` y `.gitignore` (node_modules, dist, .env.local, supabase/.temp)

**Checkpoint**: `npm run dev` abre una página en blanco, `npm test` corre (0 pruebas) y existe `supabase/config.jsonc`.

---

## Phase 2: Foundational (base de datos y piezas comunes)

**Purpose**: esquema, seguridad y piezas compartidas que necesitan todas las historias.

**⚠️ CRITICAL**: ninguna historia empieza antes de terminar esta fase.

### Pruebas primero

- [X] T007 Crear ayudantes de pruebas de base de datos en `tests/bd/ayudantes.ts`: clientes anónimo, de servicio y con sesión de un usuario; `reiniciarDatos()`; `crearNegocioDePrueba()` que inserta negocio, profesional, servicio y horario con el cliente de servicio
- [X] T008 [P] Escribir `tests/bd/esquema.test.ts`: la exclusión de `citas` rechaza citas del mismo profesional con cruce total y parcial, permite cruces si una está `cancelada`, y los `CHECK` rechazan precio negativo, duración fuera de rango, WhatsApp mal formado y enlace inválido; insertar **o editar** un negocio con enlace `panel` falla con `ENLACE_RESERVADO` (según [data-model.md](./data-model.md))
- [X] T009 [P] Escribir `tests/bd/rls.test.ts`: el negocio B no ve ni modifica nada del negocio A; el rol anónimo no puede leer ninguna tabla (incluida `enlaces_reservados`); el profesional puede cambiar `citas.estado` y el `nombre`/`enlace` de su negocio, pero no `cliente_nombre`, `precio_cop` ni insertar citas (FR-004); con el catálogo de Postgres (`has_function_privilege`), verificar que ninguna función del esquema `public` es ejecutable por `anon` o `authenticated` salvo las listadas en "Quién puede ejecutar cada función" de [contracts/rpc.md](./contracts/rpc.md) (esta prueba se mantiene válida a medida que se agregan funciones)
- [X] T010 [P] Escribir `src/dominio/formato.test.ts`: `formatearPesos(30000) === '$30.000'`, `formatearHora` → `'3:00 p. m.'`, `formatearFecha` → `'viernes 11 de diciembre'`, siempre en America/Bogota (contrato en [contracts/dominio.md](./contracts/dominio.md))
- [X] T011 [P] Escribir `src/dominio/errores.test.ts`: cada código de [contracts/rpc.md](./contracts/rpc.md) devuelve su mensaje, `ENLACE_EN_USO` y `BLOQUEO_CON_CITAS` interpolan datos, y un código desconocido devuelve el mensaje genérico

### Implementación

- [X] T012 Crear `supabase/migrations/0001_base.sql`: extensión `btree_gist`, enum `estado_cita`, tipo `timerange`, y `REVOKE` a `anon` y `authenticated` de los permisos por defecto sobre tablas y funciones de `public`, incluidos los futuros con `ALTER DEFAULT PRIVILEGES` (data-model.md: Tipos `estado_cita`, `timerange`; "Reglas de aplicación" en Permisos)
- [X] T013 Crear `supabase/migrations/0002_negocios_profesionales.sql` con las tablas `enlaces_reservados` (con su lista inicial), `negocios` y `profesionales`, sus `CHECK` y `UNIQUE`, el disparador de enlaces reservados en `negocios`, y en el mismo archivo RLS, políticas y permisos de esas tres tablas (data-model.md: `enlaces_reservados.enlace`; `negocios.dueno_id`, `negocios.nombre`, `negocios.enlace`; `profesionales.negocio_id`, `profesionales.nombre`)
- [X] T014 Crear `supabase/migrations/0003_servicios_horario.sql` con tablas, `CHECK`, FK, exclusión de rangos por día, y en el mismo archivo RLS, políticas y permisos de ambas tablas (data-model.md: `servicios.negocio_id`, `servicios.nombre`, `servicios.precio_cop`, `servicios.duracion_min`, `servicios.activo`; `horario_semanal.negocio_id`, `horario_semanal.profesional_id`, `horario_semanal.dia_semana`, `horario_semanal.rango`)
- [X] T015 Crear `supabase/migrations/0004_bloqueos_citas.sql` con tablas, FK, exclusión de citas ignorando canceladas, `CHECK` de datos del cliente, índices, y en el mismo archivo RLS, políticas y permisos (incluido `GRANT UPDATE (estado)` sobre `citas`); sin disparador de bloqueos todavía (data-model.md: `bloqueos.negocio_id`, `bloqueos.profesional_id`, `bloqueos.rango`, `bloqueos.nota`; `citas.negocio_id`, `citas.profesional_id`, `citas.servicio_id`, `citas.servicio_nombre`, `citas.rango`, `citas.duracion_min`, `citas.precio_cop`, `citas.cliente_nombre`, `citas.cliente_whatsapp`, `citas.privacidad_aceptada_en`, `citas.datos_borrados_en`, `citas.estado`, `citas.solicitud_id`)
- [X] T016 Revisar 0001–0004 contra la tabla "Permisos" de [data-model.md](./data-model.md), aplicarlas al proyecto en la nube con `npx supabase link` y `npx supabase db push`, ejecutar `npm run test:bd`, y corregir en `supabase/migrations/` hasta que T008 y T009 pasen. Hecho 2026-12-08: aplicado con `npx supabase db push --remote` (la CLI no quedó vinculada); se agregó `0005_revocar_ejecucion_publica.sql` por el permiso global de ejecución de Postgres
- [X] T017 Crear `supabase/seed.sql` con un usuario de prueba (`dueno@prueba.local`), "Barbería El Parche" (`barberia-el-parche`), su profesional, servicios de 30 y 60 min y horario lunes a sábado 9:00–12:00 y 14:00–19:00
- [X] T018 [P] Implementar `src/dominio/formato.ts` hasta que pase T010
- [X] T019 [P] Implementar `src/dominio/errores.ts` hasta que pase T011
- [X] T020 [P] Crear `src/datos/supabase.ts` (cliente único desde variables de entorno) y `src/datos/errores.ts` (extrae el código de un error de Supabase y detecta "sin conexión")
- [X] T021 [P] Crear componentes base pensados para 360 px en `src/componentes/`: `Boton.tsx`, `Campo.tsx`, `Cargando.tsx`, `MensajeError.tsx`, `SinConexion.tsx`
- [X] T022 Crear el esqueleto de rutas de [contracts/rutas.md](./contracts/rutas.md) con páginas vacías y carga diferida del panel en `src/App.tsx`

**Checkpoint**: `npx supabase db push` aplica todo sin errores en el proyecto en la nube; `npm test` y `npm run test:bd` pasan (T008–T011 en verde).

---

## Phase 3: Cálculo de horas disponibles (User Story 1, parte 1) 🎯 MVP

**Goal**: la regla central de la agenda como función pura, probada con los casos de aceptación 1, 2, 3, 4 y 6.

**Independent Test**: `npm test` pasa los casos de `disponibilidad.test.ts` sin red ni base de datos.

### Pruebas primero

- [X] T023 [P] [US1] Escribir `src/dominio/horario.test.ts`: `rangosSeCruzan` detecta rangos cruzados ('09:00–12:00' con '11:00–13:00'), acepta rangos que solo se tocan ('09:00–12:00' con '12:00–14:00') y una lista vacía o de un solo rango
- [X] T024 [P] [US1] Escribir `src/dominio/disponibilidad.test.ts` con un caso por criterio: (1) 9–12 y 30 min → 9:00…11:30; (2) cita 10:00–10:30 → sin 10:00; (3) 60 min → sin 11:30; (4) bloqueo 10–11 → nada que lo cruce; (6) `ahora` = 10:10 → nada antes de 10:30
- [X] T025 [US1] Agregar a `src/dominio/disponibilidad.test.ts` los casos límite: dos rangos 9–12 y 14–19 (US2-4: horas en ambos y ninguna entre 12 y 14), cruce parcial con una cita de 60 min, cita que no se parte entre mañana y tarde, rango que empieza a las 9:15 (9:15, 9:45…), día sin rangos (domingo cerrado) → lista vacía

### Implementación

- [X] T026 [US1] Implementar `rangosSeCruzan` en `src/dominio/horario.ts` hasta que pase T023
- [X] T027 [US1] Implementar `calcularHorasDisponibles` en `src/dominio/disponibilidad.ts` hasta que pasen T024 y T025

**Checkpoint**: casos 1, 2, 3, 4 y 6 en verde con `npm test`.

---

## Phase 4: Página pública de reserva (User Story 1, parte 2) 🎯 MVP

**Goal**: el cliente entra a `/barberia-el-parche`, elige servicio, día y hora, deja nombre y WhatsApp y recibe la confirmación; la base impide citas cruzadas.

**Independent Test**: con los datos de `seed.sql`, reservar desde el enlace y comprobar los escenarios 3 a 6 de [quickstart.md](./quickstart.md); `npm run test:bd` pasa el caso 5.

### Pruebas primero

- [X] T028 [P] [US1] Escribir `src/dominio/whatsapp.test.ts` (parte normalizar): `'300 123-4567'`, `'+57 3001234567'` y `'573001234567'` → `'573001234567'`; `'12345'` y `'6011234567'` → `null`
- [X] T029 [P] [US1] Escribir `src/dominio/reserva.test.ts`: `validarDatosReserva` (nombre vacío, WhatsApp inválido, aviso sin aceptar, caso válido) y `mensajeConfirmacion` con negocio, servicio, día y hora
- [X] T030 [P] [US1] Escribir `tests/bd/publico.test.ts`: `negocio_publico` (solo servicios activos, `tiene_horario`, `NEGOCIO_NO_EXISTE`) y `disponibilidad_publica` (rangos del día, bloqueos, ocupados sin nombres ni teléfonos, `FECHA_FUERA_DE_RANGO`, `ahora` del servidor)
- [X] T031 [P] [US1] Escribir `tests/bd/crear-reserva.test.ts`: cada código de error de `crear_reserva` en [contracts/rpc.md](./contracts/rpc.md), rechazo de 11:30 con servicio de 60 min (caso 3), de horas en bloqueo (caso 4) y pasadas (caso 6), hora fuera de la cuadrícula, reintento con el mismo `solicitud_id` devuelve la misma cita, y límite de 2 con el mismo número escrito en formatos distintos (US1-9)
- [X] T032 [P] [US1] Escribir `tests/bd/concurrencia.test.ts` (caso 5): dos `crear_reserva` en paralelo con `Promise.all` para la misma hora y para horas con cruce parcial, repetido 20 veces; siempre exactamente 1 cita y el otro recibe `HORA_NO_DISPONIBLE`

### Implementación

- [X] T033 [P] [US1] Implementar `normalizarWhatsapp` en `src/dominio/whatsapp.ts` hasta que pase T028
- [X] T034 [P] [US1] Implementar `validarDatosReserva` y `mensajeConfirmacion` en `src/dominio/reserva.ts` hasta que pase T029
- [X] T035 [US1] Crear `supabase/migrations/0006_funciones_publicas.sql` con `negocio_publico` y `disponibilidad_publica` (`SECURITY DEFINER`, `search_path` fijo, `GRANT EXECUTE` solo a `anon` y `authenticated` según rpc.md) hasta que pasen T030 y T009
- [X] T036 [US1] Crear `supabase/migrations/0007_crear_reserva.sql` con `crear_reserva`: candado del profesional, validaciones en el orden de rpc.md, copia de servicio, precio y duración, y `23P01` → `HORA_NO_DISPONIBLE`, `GRANT EXECUTE` a `anon` y `authenticated`, hasta que pasen T031, T032 y T009 (data-model.md: `citas.rango`, `citas.precio_cop`, `citas.duracion_min`, `citas.servicio_nombre`, `citas.cliente_whatsapp`, `citas.privacidad_aceptada_en`, `citas.solicitud_id`)
- [X] T037 [US1] Crear `src/datos/publico.ts` con funciones tipadas para las tres funciones públicas que devuelven `{ ok, datos }` o `{ ok: false, codigo }`
- [X] T038 [US1] Crear `src/paginas/publico/PaginaNegocio.tsx`: nombre del negocio, lista de servicios con precio y duración, mensaje claro si no hay servicios u horario, y pie "Hecho con Negocio al Clic"
- [X] T039 [US1] Crear `src/paginas/publico/SelectorDia.tsx` (hoy a 30 días, en hora de Colombia; desde 2026-12-22, hoy + 5 días en cuadrícula, migración 0010) y `src/paginas/publico/ListaHoras.tsx` (llama a `disponibilidad_publica` y usa `calcularHorasDisponibles` con el `ahora` del servidor; estado "No hay horas disponibles este día")
- [X] T040 [US1] Crear `src/paginas/publico/FormularioReserva.tsx`: nombre, WhatsApp, casilla del aviso con enlace a `/privacidad`, `solicitud_id` por intento, botón desactivado mientras envía, reintento seguro y, si llega `HORA_NO_DISPONIBLE`, mensaje y horas recargadas
- [X] T041 [US1] Crear `src/paginas/publico/ConfirmacionReserva.tsx` con "Tu cita quedó reservada", día, hora y servicio, y conectar el flujo servicio → día → hora → datos → confirmación en `PaginaNegocio.tsx`
- [X] T042 [P] [US1] Crear `src/paginas/publico/PaginaPrivacidad.tsx` con el texto base del aviso (Ley 1581): datos pedidos, finalidad, responsable (el negocio) y encargado (Negocio al Clic), borrado a los 6 meses y derecho a pedir el borrado al negocio

**Checkpoint**: un cliente reserva desde el celular con los datos de prueba; caso 5 en verde con `npm run test:bd`. **Este es el primer entregable demostrable.**

---

## Phase 5: Agenda del profesional (User Story 3)

**Goal**: el profesional entra, ve su agenda del día y los siguientes, y marca cada cita como "Atendido", "No llegó" o cancelada; también borra datos de un cliente a pedido.

**Independent Test**: entrar con `dueno@prueba.local`, ver las citas creadas en la fase 4 ordenadas por hora y cambiar su estado (escenarios 8 y 11 de quickstart.md).

### Pruebas primero

- [X] T043 [P] [US3] Escribir en `src/dominio/resumen.test.ts` las pruebas de `etiquetaCita`: "Reservada", "Sin marcar" (reservada con fin pasado), "Atendido", "No llegó", "Cancelada"
- [X] T044 [P] [US3] Escribir `tests/bd/agenda.test.ts`: agenda de un día local ordenada por hora (US3-1, US3-5); cambiar a `atendida`, `no_llego`, `cancelada` y corregir (US3-2, US3-3); cancelar libera la hora para una nueva `crear_reserva` (US3-4); reactivar una cancelada cuya hora ya se tomó falla con exclusión
- [X] T045 [P] [US3] Escribir `tests/bd/borrar-datos.test.ts`: `borrar_datos_cliente` deja en `NULL` nombre, WhatsApp y aceptación de todas las citas de ese número en el negocio, cancela las futuras reservadas, rechaza citas de otro negocio y devuelve `DATOS_YA_BORRADOS` la segunda vez (US3-6)

### Implementación

- [X] T046 [US3] Implementar `etiquetaCita` en `src/dominio/resumen.ts` hasta que pase T043
- [X] T047 [US3] Crear `supabase/migrations/0008_borrar_datos_cliente.sql` con `GRANT EXECUTE` solo a `authenticated`, hasta que pasen T045 y T009 (data-model.md: `citas.cliente_nombre`, `citas.cliente_whatsapp`, `citas.privacidad_aceptada_en`, `citas.datos_borrados_en`, `citas.estado`)
- [X] T048 [US3] Crear `src/datos/sesion.ts` (iniciar y cerrar sesión, sesión actual, negocio del usuario) y `src/componentes/RutaProtegida.tsx` (sin sesión → `/entrar`)
- [X] T049 [US3] Crear `src/paginas/cuenta/PaginaEntrar.tsx` con correo y contraseña y errores en español claro
- [X] T050 [US3] Crear `src/datos/panel.ts` con `agendaDelDia(fecha)`, `obtenerCita(id)`, `cambiarEstado(id, estado)` y `borrarDatosCliente(id)` hasta que pase T044
- [X] T051 [US3] Crear `src/paginas/panel/PaginaAgenda.tsx`: día actual con flechas a los días siguientes, citas ordenadas con hora, servicio, cliente (o "Cliente eliminado") y etiqueta de estado
- [X] T052 [US3] Crear `src/paginas/panel/PaginaCita.tsx`: botones "Atendido", "No llegó" y "Cancelar cita" (máximo 2 toques desde la agenda, confirmación al cancelar) y "Borrar datos del cliente" con confirmación

**Checkpoint**: el profesional de prueba gestiona desde el celular las citas que reservan los clientes.

---

## Phase 6: WhatsApp y resumen del día (User Stories 5 y 6)

**Goal**: desde cada cita se abre WhatsApp con un mensaje listo; la agenda muestra el resumen del día.

**Independent Test**: escenarios 9 y 10 de quickstart.md; `npm test` pasa `whatsapp.test.ts` y `resumen.test.ts`.

### Pruebas primero

- [X] T053 [P] [US5] Agregar a `src/dominio/whatsapp.test.ts` las pruebas de `enlaceWhatsapp`: URL `https://wa.me/573001234567?text=…`, texto codificado, mensajes de "confirmar" y "recordar" con negocio, cliente, servicio, día y hora en formato colombiano
- [X] T054 [P] [US6] Agregar a `src/dominio/resumen.test.ts` las pruebas de `resumenDelDia`: escenario US6-1 (5 citas, 3 atendidas de $30.000, 1 no llegó → total $90.000), US6-2 (cancelada no cuenta) y US6-3 ("Sin marcar" no suma al total)

### Implementación

- [X] T055 [P] [US5] Implementar `enlaceWhatsapp` en `src/dominio/whatsapp.ts` hasta que pase T053
- [X] T056 [P] [US6] Implementar `resumenDelDia` en `src/dominio/resumen.ts` hasta que pase T054
- [X] T057 [US5] Agregar en `src/paginas/panel/PaginaCita.tsx` los botones "Confirmar por WhatsApp" y "Recordar por WhatsApp" (se ocultan si los datos del cliente fueron borrados)
- [X] T058 [US6] Crear `src/paginas/panel/TarjetaResumen.tsx` (citas, atendidas, no llegó, sin marcar, total en pesos) y mostrarla arriba de la agenda en `src/paginas/panel/PaginaAgenda.tsx`

**Checkpoint**: flujo diario completo del profesional con datos de prueba.

---

## Phase 7: Registro y configuración del negocio (User Story 2)

**Goal**: un profesional nuevo crea su cuenta, su negocio con enlace propio, sus servicios y su horario, sin depender de los datos de prueba.

**Independent Test**: escenarios 1 y 2 de quickstart.md con una cuenta nueva y luego reservar en su enlace.

### Pruebas primero

- [X] T059 [P] [US2] Escribir `src/dominio/enlace.test.ts`: `crearEnlace('Barbería El Parche') === 'barberia-el-parche'`, quita tildes, ñ y símbolos, recorta a 50; `esEnlaceValido`; los enlaces reservados de [contracts/rutas.md](./contracts/rutas.md) no son válidos; agregar en `tests/bd/negocio.test.ts` una prueba de que `ENLACES_RESERVADOS` coincide con la tabla `enlaces_reservados`
- [X] T060 [P] [US2] Escribir `tests/bd/negocio.test.ts`: `crear_negocio` crea negocio y un profesional (US2-1); `ENLACE_EN_USO` con sugerencia y `enlace_disponible` (US2-2); `YA_TIENE_NEGOCIO`, `ENLACE_RESERVADO`, `ENLACE_INVALIDO`; editar el enlace con `update` a uno usado → `ENLACE_EN_USO` y a uno reservado → `ENLACE_RESERVADO`
- [X] T061 [P] [US2] Escribir `tests/bd/configuracion.test.ts`: crear, editar y desactivar servicios con RLS (US2-3); reemplazar rangos de un día y rechazo de rangos cruzados (US2-4); `negocio_publico` sin servicios activos o sin horario → `tiene_horario` falso o lista vacía (US2-5)

### Implementación

- [X] T062 [P] [US2] Implementar `src/dominio/enlace.ts` hasta que pase T059
- [X] T063 [US2] Crear `supabase/migrations/0009_negocio.sql` con `crear_negocio` (`GRANT EXECUTE` solo a `authenticated`) y `enlace_disponible` (a `anon` y `authenticated`), ambas leyendo la tabla `enlaces_reservados`, hasta que pasen T060 y T009 (data-model.md: `enlaces_reservados.enlace`; `negocios.dueno_id`, `negocios.nombre`, `negocios.enlace`; `profesionales.nombre`)
- [X] T064 [US2] Crear `src/paginas/cuenta/PaginaRegistro.tsx`: correo (escrito dos veces y deben coincidir), contraseña, nombre del negocio y enlace sugerido editable con disponibilidad en vivo; el registro abre sesión de inmediato (sin confirmación de correo, [research.md](./research.md) R11b), llama a `crear_negocio` y lleva a `/panel`
- [X] T065 [P] [US2] Crear `src/paginas/cuenta/PaginaRecuperar.tsx` (pedir correo y fijar nueva contraseña al volver del enlace) y ajustar `src/componentes/RutaProtegida.tsx` para llevar a `/registro` si la cuenta no tiene negocio
- [X] T066 [US2] Agregar a `src/datos/panel.ts` servicios (listar, crear, editar, desactivar) y horario (leer, reemplazar rangos de un día) hasta que pase T061
- [X] T067 [US2] Crear `src/paginas/panel/PaginaServicios.tsx`: lista "Nombre · $30.000 · 30 min", formulario con validación de precio y duración, desactivar (data-model.md: `servicios.nombre`, `servicios.precio_cop`, `servicios.duracion_min`, `servicios.activo`)
- [X] T068 [US2] Crear `src/paginas/panel/PaginaHorario.tsx`: cada día abierto o cerrado, agregar y quitar rangos, aviso si se cruzan usando `rangosSeCruzan` (data-model.md: `horario_semanal.dia_semana`, `horario_semanal.rango`)
- [X] T069 [P] [US2] Crear `src/paginas/panel/PaginaMiNegocio.tsx` (ruta `/panel/negocio`: editar nombre y enlace con disponibilidad en vivo; antes de guardar un enlace nuevo mostrar "Tu enlace anterior dejará de funcionar. Comparte el nuevo con tus clientes." y pedir confirmación; copiar y compartir el enlace) y `src/paginas/PaginaInicio.tsx` (ruta `/` con "Crear mi agenda" y "Entrar")

**Checkpoint**: un negocio real puede registrarse y recibir reservas sin datos de prueba.

---

## Phase 8: Bloqueos de tiempo (User Story 4)

**Goal**: el profesional bloquea ratos o días completos y nadie puede reservar en ellos.

**Independent Test**: escenario 7 de quickstart.md.

### Pruebas primero

- [X] T070 [P] [US4] Agregar a `src/dominio/horario.test.ts` las pruebas de `rangoDiaCompleto(fecha)` (00:00 a 00:00 del día siguiente en Bogotá) y a `src/dominio/disponibilidad.test.ts` el caso de bloqueo de día completo → sin horas (US4-2)
- [X] T071 [P] [US4] Escribir `tests/bd/bloqueos.test.ts`: bloqueo sobre una cita → `BLOQUEO_CON_CITAS` con la hora de la cita (US4-3); bloqueo libre se crea y aparece en `disponibilidad_publica` (US4-1); al eliminarlo la hora vuelve (US4-4); bloqueo y reserva en paralelo sobre el mismo rango → nunca quedan los dos

### Implementación

- [X] T072 [US4] Implementar `rangoDiaCompleto` en `src/dominio/horario.ts` hasta que pase T070
- [X] T073 [US4] Crear `supabase/migrations/0011_disparador_bloqueos.sql`: disparador `BEFORE INSERT OR UPDATE` con el candado del profesional que rechaza cruces con citas activas, hasta que pase T071 (data-model.md: `bloqueos.rango`)
- [X] T074 [US4] Agregar a `src/datos/panel.ts` listar, crear y eliminar bloqueos
- [X] T075 [US4] Crear `src/paginas/panel/PaginaBloqueos.tsx`: fecha, "día completo" o rango de horas, nota opcional, lista de próximos bloqueos y botón eliminar (data-model.md: `bloqueos.nota`)

**Checkpoint**: todas las historias de la spec funcionan de forma independiente.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: borrado automático de datos, rendimiento, revisión y publicación.

- [ ] T076 Escribir `tests/bd/purga.test.ts`: `purgar_datos_vencidos` anonimiza un WhatsApp cuya última cita terminó hace más de 6 meses y no toca a uno con una cita reciente (FR-032)
- [ ] T077 Crear `supabase/migrations/0012_purga_datos.sql`: extensión `pg_cron`, `purgar_datos_vencidos()` sin `GRANT EXECUTE` a ningún rol de clientes y trabajo diario a las 08:00 UTC, hasta que pasen T076 y T009 (data-model.md: `citas.datos_borrados_en`)
- [ ] T078 [P] Medir el paquete de la página pública con `npm run build` y ajustar la carga diferida en `src/App.tsx` hasta quedar en ≤ 150 KB comprimido
- [ ] T079 [P] Revisar todas las pantallas de `src/paginas/` a 360 px: textos en español claro, botones fáciles de tocar, contraste de la paleta, estados de carga y sin conexión
- [ ] T080 Ejecutar los 13 escenarios de [quickstart.md](./quickstart.md) en local y anotar resultados en `specs/001-agenda-profesional-unico/checklists/validacion.md`
- [ ] T082 Configurar un SMTP propio en Supabase (Authentication → Emails → SMTP Settings; p. ej. Resend o Brevo, plan gratis) con remitente del dominio `negocioalclic.com`, y probar "Olvidé mi contraseña" con un correo que no sea del equipo de Supabase. Motivo (hallazgo 2026-12-22): el correo por defecto de Supabase solo entrega a miembros del equipo de la organización y unos pocos por hora, así que FR-001 (recuperar contraseña) no funcionaría para profesionales reales
- [ ] T081 Publicar: proyecto Supabase gratis (`npx supabase db push`), Vercel con variables y dominio `agenda.negocioalclic.com`, URLs de Auth y "Confirm email" desactivado; repetir escenarios 1, 3 y 9 en producción (pasos en quickstart.md, "Publicación")

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (F1)** → **Foundational (F2)** → bloquea todo lo demás.
- **F3 Horas disponibles** depende de F2.
- **F4 Página pública** depende de F3 (usa `calcularHorasDisponibles`).
- **F5 Agenda** depende de F2; en la práctica después de F4 para tener citas que gestionar.
- **F6 WhatsApp y resumen** depende de F5 (`PaginaCita`, `PaginaAgenda`, `resumen.ts`).
- **F7 Registro (US2)** depende de F2 y de `RutaProtegida` (T048).
- **F8 Bloqueos (US4)** depende de F2 y de F3; `crear_reserva` ya revisa bloqueos desde F4.
- **F9 Pulido** depende de todo lo anterior.

### User Story Dependencies

- **US1** (F3 + F4): solo F2. Se prueba con `seed.sql`.
- **US3** (F5): F2; usa citas creadas por US1 o por los ayudantes de prueba.
- **US5 y US6** (F6): sobre las pantallas de US3.
- **US2** (F7): F2 + T048. Independiente de US1, US3 y US4.
- **US4** (F8): F2 + T026 + T027.

### Within Each Phase

- Las pruebas se escriben primero y deben fallar.
- Migraciones antes de `src/datos/`; `src/datos/` antes de las páginas.
- Cerrar el checkpoint antes de pasar a la siguiente fase.

### Parallel Opportunities

- F1: T003–T006.
- F2: pruebas T008–T011 juntas; luego T018–T021 juntas.
- F4: pruebas T028–T032 juntas; T033 y T034 juntas; T042 en cualquier momento.
- F6: T053 + T054, luego T055 + T056.
- Con dos personas: F7 (US2) puede avanzar en paralelo con F5–F6.

---

## Parallel Example: Phase 4 (página pública)

```bash
# Pruebas primero, todas a la vez:
Task: "T028 normalizarWhatsapp en src/dominio/whatsapp.test.ts"
Task: "T029 validarDatosReserva y mensajeConfirmacion en src/dominio/reserva.test.ts"
Task: "T030 funciones públicas en tests/bd/publico.test.ts"
Task: "T031 crear_reserva en tests/bd/crear-reserva.test.ts"
Task: "T032 caso 5 en tests/bd/concurrencia.test.ts"

# Luego, funciones puras en paralelo:
Task: "T033 src/dominio/whatsapp.ts"
Task: "T034 src/dominio/reserva.ts"
```

---

## Implementation Strategy

### MVP First

1. F1 + F2 (base lista).
2. F3: casos 1, 2, 3, 4 y 6 en verde.
3. F4: reserva pública con datos de prueba y caso 5 en verde. **Parar y validar.**

### Incremental Delivery

1. F5 → el profesional de prueba gestiona citas.
2. F6 → WhatsApp y resumen.
3. F7 → primer negocio real puede registrarse (**mínimo para un piloto real**).
4. F8 → bloqueos.
5. F9 → borrado automático, rendimiento y publicación.

---

## Notes

- [P] = archivos distintos y sin dependencias pendientes.
- Verificar que cada prueba falle antes de implementar.
- Hacer un commit al cerrar cada tarea o grupo pequeño.
- No construir nada fuera de la spec 001 (Principio VII).
