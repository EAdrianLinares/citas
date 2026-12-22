# Feature Specification: Agenda de citas para un solo profesional (versión gratis)

**Feature Branch**: `001-agenda-profesional-unico`

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "Agenda de citas en línea para un negocio de servicios con un solo
profesional (versión gratis). Primer nicho: barberías en Colombia. Problema: hoy las citas se
anotan en cuaderno o por chat, se cruzan turnos y los clientes no llegan."

## Clarifications

### Session 2026-12-08

- Q: ¿Cada cuántos minutos deben ofrecerse las horas para reservar? → A: Cada 30 minutos, fijo,
  desde el inicio de cada rango de atención (no configurable en esta versión).
- Q: ¿Cuántas citas pendientes puede tener a la vez un mismo número de WhatsApp en un negocio?
  → A: Hasta 2 citas en estado "reservada" con hora futura por número de WhatsApp y negocio.
- Q: ¿Por cuánto tiempo se guardan el nombre y el WhatsApp de un cliente después de su última
  cita? → A: 6 meses desde su última cita; después se borran automáticamente.
- Q: ¿Cómo puede un cliente pedir que borren sus datos antes de que se cumplan los 6 meses?
  → A: Se lo pide al negocio (por WhatsApp o en persona) y el profesional los borra con el botón
  "Borrar datos del cliente" en su panel.
- Q: ¿Qué pasa con una cita cuya hora ya pasó y que el profesional no marcó como "atendido" ni
  "no llegó"? → A: Sigue como "reservada", se muestra como "Sin marcar" en la agenda y el
  resumen, y no suma al total hasta que se marque "atendido".
- Q: ¿La cuenta nueva del profesional debe confirmar su correo? → A: No, durante el piloto; entra
  de inmediato y el formulario pide el correo dos veces.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - El cliente reserva una cita desde el enlace del negocio (Priority: P1)

Un cliente abre en su celular el enlace público del negocio (por ejemplo
`agenda.negocioalclic.com/barberia-el-parche`), elige un servicio, elige un día y ve solo las
horas en que de verdad lo pueden atender. Escoge una hora, escribe su nombre y su número de
WhatsApp, acepta el aviso de privacidad y confirma. Ve un mensaje claro con el día, la hora y el
servicio de su cita. No necesita crear una cuenta.

**Why this priority**: es la razón de ser del producto: reemplaza el cuaderno y el chat, y evita
turnos cruzados. Sin esto no hay agenda.

**Independent Test**: con un negocio que ya tiene un servicio y un horario cargados, un cliente
puede reservar desde el enlace y la cita queda guardada sin cruzarse con otras.

**Acceptance Scenarios**:

1. **Given** un horario de 9:00 a 12:00, un servicio de 30 minutos y ninguna cita, **When** el
   cliente elige ese día, **Then** se ofrecen espacios desde las 9:00 hasta las 11:30
   (9:00, 9:30, 10:00, 10:30, 11:00 y 11:30).
2. **Given** una cita ya tomada de 10:00 a 10:30, **When** el cliente elige ese día para un
   servicio de 30 minutos, **Then** las 10:00 no aparece disponible.
3. **Given** un horario de 9:00 a 12:00 y un servicio de 60 minutos, **When** el cliente elige
   ese día, **Then** las 11:30 no aparece, porque la cita terminaría después de las 12:00.
4. **Given** un bloqueo de 10:00 a 11:00, **When** el cliente elige ese día, **Then** no aparece
   ningún espacio que se cruce con ese bloqueo.
5. **Given** dos clientes que intentan reservar la misma hora al mismo tiempo, **When** ambos
   confirman, **Then** solo una cita queda guardada y al otro cliente se le dice que esa hora ya
   no está disponible y se le muestran las horas que siguen libres para que escoja otra.
6. **Given** que el cliente consulta el día actual, **When** ve las horas disponibles, **Then**
   no aparece ninguna hora que ya haya pasado según la hora de Colombia.
7. **Given** un cliente que eligió servicio, día y hora, **When** escribe nombre y WhatsApp
   válidos, acepta el aviso de privacidad y confirma, **Then** ve el mensaje "Tu cita quedó
   reservada" con el día, la hora y el servicio.
8. **Given** un cliente que deja el nombre vacío, escribe un WhatsApp con formato inválido o no
   acepta el aviso de privacidad, **When** intenta confirmar, **Then** la cita no se guarda y ve
   un mensaje que le dice qué corregir.
9. **Given** un número de WhatsApp que ya tiene 2 citas reservadas a futuro en el negocio,
   **When** intenta reservar una tercera, **Then** la cita no se guarda y el cliente ve un mensaje
   que le explica el límite y le sugiere escribirle al negocio.

---

### User Story 2 - El profesional registra su negocio y lo deja listo para recibir reservas (Priority: P1)

El profesional (que en esta versión también es el dueño) crea su cuenta, registra su negocio con
un nombre y obtiene su enlace público propio. Crea sus servicios con nombre, precio en pesos y
duración en minutos, y define su horario de atención para cada día de la semana.

**Why this priority**: sin negocio, servicios y horario no hay nada que el cliente pueda
reservar; es el requisito previo de la historia 1.

**Independent Test**: un profesional nuevo puede, desde el celular, registrarse, crear un
servicio y un horario, abrir su enlace público y ver horas disponibles.

**Acceptance Scenarios**:

1. **Given** un profesional sin cuenta, **When** se registra y escribe el nombre "Barbería El
   Parche", **Then** su negocio queda creado con el enlace `.../barberia-el-parche`.
2. **Given** que ya existe un negocio con el enlace `barberia-el-parche`, **When** otro negocio
   intenta usar el mismo enlace, **Then** se le avisa que ese enlace ya está en uso y se le
   sugiere otro disponible.
3. **Given** un negocio registrado, **When** el profesional crea el servicio "Corte clásico"
   con precio 30000 y duración 30 minutos, **Then** el servicio aparece en su lista como
   "Corte clásico · $30.000 · 30 min" y en la página pública.
4. **Given** un negocio registrado, **When** el profesional define el lunes de 9:00 a 12:00 y de
   14:00 a 19:00 y marca el domingo como cerrado, **Then** el lunes se ofrecen horas solo en esos
   dos rangos y el domingo no se ofrece ninguna hora.
5. **Given** un negocio sin servicios activos o sin horario, **When** un cliente abre el enlace,
   **Then** ve un mensaje claro de que el negocio todavía no tiene horas para reservar.

---

### User Story 3 - El profesional ve y gestiona su agenda en el celular (Priority: P2)

El profesional ve en el celular su agenda del día y de los próximos días, con hora, servicio y
cliente de cada cita. Marca cada cita como "atendido" o "no llegó", y puede cancelar una cita
cuando el cliente avisa que no va, para que esa hora vuelva a quedar libre.

**Why this priority**: es lo que el profesional usa todo el día; aporta valor apenas existen
reservas.

**Independent Test**: con citas ya reservadas, el profesional ve su agenda ordenada por hora y
puede cambiar el estado de cada cita.

**Acceptance Scenarios**:

1. **Given** tres citas reservadas para hoy, **When** el profesional abre su agenda, **Then** ve
   las tres ordenadas por hora con servicio, nombre del cliente y estado.
2. **Given** una cita reservada, **When** el profesional la marca como "atendido", **Then** su
   estado cambia a "atendido" y se suma al resumen del día.
3. **Given** una cita reservada, **When** el profesional la marca como "no llegó", **Then** su
   estado cambia a "no llegó".
4. **Given** una cita reservada a las 10:00, **When** el profesional la cancela, **Then** la cita
   deja de ocupar el horario y las 10:00 vuelve a aparecer disponible para los clientes.
5. **Given** que el profesional quiere ver otro día, **When** avanza a los próximos días, **Then**
   ve las citas de cada día seleccionado.
6. **Given** un cliente con una cita pasada y una cita futura reservada que pide que borren sus
   datos, **When** el profesional usa "Borrar datos del cliente" y confirma, **Then** el nombre y
   el WhatsApp desaparecen, la cita pasada aparece como "Cliente eliminado" y la cita futura queda
   cancelada, liberando su hora.

---

### User Story 4 - El profesional crea bloqueos de tiempo (Priority: P2)

El profesional crea bloqueos en fechas específicas (almuerzo, diligencias, días libres) para que
nadie pueda reservar en esos ratos.

**Why this priority**: evita reservas en momentos en que el profesional no estará, pero el
producto ya funciona sin bloqueos.

**Independent Test**: tras crear un bloqueo, las horas que se cruzan con él dejan de ofrecerse en
la página pública.

**Acceptance Scenarios**:

1. **Given** un bloqueo el martes de 13:00 a 14:00, **When** un cliente consulta el martes,
   **Then** no aparece ningún espacio que se cruce con ese rango.
2. **Given** un bloqueo de día completo el sábado, **When** un cliente consulta el sábado,
   **Then** no aparece ninguna hora.
3. **Given** que ya hay una cita reservada de 10:00 a 10:30, **When** el profesional intenta
   crear un bloqueo de 10:00 a 11:00, **Then** se le avisa que hay una cita en ese rango y el
   bloqueo no se crea hasta que cancele o mueva la cita.
4. **Given** un bloqueo existente, **When** el profesional lo elimina, **Then** esas horas vuelven
   a ofrecerse si están dentro del horario.

---

### User Story 5 - El profesional confirma o recuerda la cita por WhatsApp (Priority: P3)

Desde cada cita, el profesional toca un botón que abre WhatsApp con un mensaje ya escrito para
confirmar o recordar la cita al cliente. El profesional lo envía él mismo.

**Why this priority**: reduce las ausencias, pero es un apoyo que no bloquea la reserva.

**Independent Test**: desde una cita, el botón abre WhatsApp con el número del cliente y un texto
que incluye nombre, servicio, día y hora.

**Acceptance Scenarios**:

1. **Given** una cita de Juan para "Corte clásico" el viernes 11 de diciembre a las 3:00 p. m.,
   **When** el profesional toca "Confirmar por WhatsApp", **Then** se abre WhatsApp con el chat de
   Juan y un mensaje ya escrito con el nombre del negocio, el servicio, el día y la hora.
2. **Given** la misma cita, **When** el profesional toca "Recordar por WhatsApp", **Then** se abre
   WhatsApp con un mensaje de recordatorio ya escrito; nada se envía sin que el profesional lo
   decida.

---

### User Story 6 - El profesional ve el resumen del día (Priority: P3)

El profesional ve un resumen básico del día: número de citas, cuántas atendió, cuántas no
llegaron y el total en pesos de lo atendido.

**Why this priority**: da control del negocio, pero depende de que ya existan citas y estados.

**Independent Test**: con citas en distintos estados, el resumen muestra los conteos y el total
correctos.

**Acceptance Scenarios**:

1. **Given** hoy hay 5 citas: 3 atendidas de $30.000, 1 que no llegó y 1 reservada, **When** el
   profesional ve el resumen del día, **Then** ve: 5 citas, 3 atendidas, 1 no llegó y total
   atendido $90.000 (si la hora de la cita reservada ya pasó, también ve 1 "Sin marcar").
2. **Given** que hoy se canceló una cita, **When** el profesional ve el resumen, **Then** la cita
   cancelada no se cuenta en las citas del día ni en el total.
3. **Given** que a las 6:00 p. m. hay una cita de las 3:00 p. m. que sigue "reservada", **When**
   el profesional ve el resumen, **Then** la cita aparece en "Sin marcar" y no suma al total
   hasta que la marque como "atendido".

---

### Edge Cases

- **Reserva simultánea**: dos clientes confirman la misma hora al mismo tiempo; solo una queda
  guardada y el otro recibe un mensaje claro para escoger otra hora (también cuando las citas se
  cruzan solo en parte, por ejemplo un servicio de 60 minutos a las 10:00 y otro a las 10:30).
- **La hora pasó mientras el cliente llenaba el formulario**: al confirmar, si la hora ya pasó,
  no se guarda y se le pide escoger otra.
- **Cambios del profesional mientras el cliente reserva**: si el profesional crea un bloqueo o
  cambia el horario y la hora elegida ya no está disponible, la reserva no se guarda y se avisa.
- **Cambios de precio, duración u horario**: las citas ya reservadas conservan su hora, duración
  y precio originales; los cambios solo aplican a reservas nuevas.
- **Cita que pasó sin marcar**: sigue "reservada", se ve como "Sin marcar" y no suma al total
  hasta que el profesional la marque (FR-025, FR-027).
- **Servicio desactivado**: un servicio desactivado deja de ofrecerse, pero sus citas existentes
  siguen en la agenda.
- **Horario con varios rangos el mismo día** (mañana y tarde): una cita no puede quedar partida
  entre los dos rangos.
- **Día sin horas disponibles**: se muestra "No hay horas disponibles este día" y se invita a
  elegir otro día.
- **Dispositivo del cliente con otra zona horaria**: las horas siempre se muestran y calculan en
  hora de Colombia.
- **Número de WhatsApp con espacios, guiones o con +57**: se acepta y se guarda en un formato
  único. El límite de 2 citas pendientes (FR-031) se cuenta sobre ese formato, para que
  "300 123 4567" y "+57 3001234567" sean el mismo número.
- **Tercera reserva con el mismo WhatsApp**: se rechaza con un mensaje claro (FR-031).
- **Cliente que vuelve después de que se borraron sus datos**: reserva como cliente nuevo, con
  su nombre y WhatsApp, y acepta otra vez el aviso de privacidad.
- **El profesional cambia su enlace**: el enlace anterior deja de funcionar y muestra "No
  encontramos este negocio"; antes de guardar se le avisa para que comparta el nuevo (FR-002).
- **Cita marcada "no llegó" antes de terminar su hora**: sigue ocupando su rango; el resto de ese
  tiempo no se ofrece a otros clientes (FR-013).
- **Conexión lenta o caída al confirmar**: el cliente ve que la reserva está en proceso; si falla,
  ve un mensaje claro y puede intentar de nuevo sin crear citas duplicadas.

## Requirements *(mandatory)*

### Functional Requirements

**Negocio y cuenta del profesional**

- **FR-001**: El sistema DEBE permitir que el profesional cree una cuenta con correo y
  contraseña, inicie sesión y recupere su contraseña. En esta versión la cuenta no requiere
  confirmar el correo: el profesional entra de inmediato al registrarse, y el formulario pide el
  correo dos veces para evitar errores de escritura.
- **FR-002**: Cada cuenta DEBE tener exactamente un negocio, con nombre y un enlace público
  único generado a partir del nombre (sin tildes, en minúsculas y con guiones), que el
  profesional puede editar. Al cambiarlo, el sistema DEBE avisar: "Tu enlace anterior dejará de
  funcionar. Comparte el nuevo con tus clientes." Los nombres de pantallas de la aplicación
  (`panel`, `entrar`, `registro`, etc.) no se pueden usar como enlace, ni al crear ni al editar.
- **FR-003**: El sistema DEBE impedir enlaces repetidos entre negocios y sugerir una alternativa
  cuando el enlace ya está en uso.
- **FR-004**: Cada negocio DEBE poder ver y modificar únicamente sus propios servicios, horarios,
  bloqueos, citas y datos de clientes.

**Servicios**

- **FR-005**: El profesional DEBE poder crear, editar y desactivar servicios con nombre, precio
  en pesos colombianos (número entero, sin decimales) y duración en minutos.
- **FR-006**: La duración de un servicio DEBE estar entre 5 y 480 minutos y el precio DEBE ser
  mayor o igual a $0.
- **FR-007**: Los precios DEBEN mostrarse con formato colombiano (ej.: $30.000).

**Horario de atención y bloqueos**

- **FR-008**: El profesional DEBE poder definir, para cada día de la semana, si atiende o no y uno
  o más rangos de atención que no se crucen entre sí (ej.: 9:00–12:00 y 14:00–19:00).
- **FR-009**: El profesional DEBE poder crear y eliminar bloqueos en una fecha específica, por un
  rango de horas o por el día completo, con una nota opcional (ej.: "Almuerzo").
- **FR-010**: El sistema DEBE impedir crear un bloqueo que se cruce con una cita no cancelada y
  explicar cuál cita lo impide.

**Horas disponibles**

- **FR-011**: Las horas candidatas DEBEN generarse cada 30 minutos, fijo, desde el inicio de cada
  rango de atención; el intervalo no es configurable en esta versión.
- **FR-012**: Una hora solo DEBE ofrecerse si el servicio completo (inicio + duración) cabe dentro
  de un mismo rango de atención de ese día.
- **FR-013**: No DEBEN ofrecerse horas cuya duración se cruce, aunque sea en parte, con una cita
  no cancelada (reservada, atendida o "no llegó"), ni con un bloqueo. Las citas canceladas no
  ocupan horario.
- **FR-014**: En el día actual no DEBEN ofrecerse horas cuyo inicio ya pasó.
- **FR-015**: El cliente DEBE poder consultar y reservar desde hoy hasta 5 días hacia adelante
  (hoy y los 5 días siguientes). Cambiado de 30 a 5 días el 2026-12-22 a pedido del usuario: el
  cliente ve los días sin deslizar y el profesional no compromete agenda tan lejana.
- **FR-016**: Todas las horas DEBEN calcularse, guardarse y mostrarse en hora de Colombia
  (America/Bogota), sin importar la zona horaria del dispositivo.

**Reserva del cliente**

- **FR-017**: El cliente DEBE poder reservar sin crear cuenta, eligiendo servicio, día y hora, y
  escribiendo solo su nombre y su número de WhatsApp.
- **FR-018**: El sistema DEBE validar que el nombre no esté vacío y que el WhatsApp sea un celular
  colombiano válido (10 dígitos que empiezan por 3, con o sin el indicativo +57).
- **FR-019**: Antes de confirmar, el cliente DEBE aceptar un aviso de privacidad que explica para
  qué se usan su nombre y su WhatsApp, conforme a la Ley 1581 de 2012; sin esa aceptación la
  reserva no se guarda.
- **FR-020**: El sistema DEBE garantizar que nunca existan dos citas activas del mismo profesional
  que se crucen en el tiempo, incluso si se intentan guardar al mismo tiempo; la regla DEBE
  cumplirse aunque la pantalla falle.
- **FR-021**: Si la hora elegida ya no está disponible al confirmar, el sistema DEBE informar
  "Esa hora ya no está disponible. Escoge otra." y mostrar las horas libres actualizadas.
- **FR-022**: Al reservar con éxito, el cliente DEBE ver un mensaje claro con el nombre del
  negocio, el servicio, el día y la hora de su cita.
- **FR-023**: La cita DEBE guardar el precio y la duración del servicio en el momento de reservar.
- **FR-031**: Un mismo número de WhatsApp DEBE poder tener como máximo 2 citas en estado
  "reservada" con hora futura en el mismo negocio. Si intenta una tercera, la reserva no se guarda
  y el cliente ve: "Ya tienes 2 citas reservadas en este negocio. Si necesitas otra, escríbele
  por WhatsApp." Las citas atendidas, canceladas, "no llegó" o ya pasadas no cuentan.
- **FR-032**: El nombre y el WhatsApp de un cliente DEBEN borrarse automáticamente cuando pasen
  6 meses desde su última cita. Sus citas pasadas se conservan sin datos personales (se muestran
  como "Cliente eliminado"), para que el historial y los totales no cambien. El aviso de
  privacidad DEBE informar este plazo.
- **FR-033**: Desde una cita, el profesional DEBE poder usar "Borrar datos del cliente" para
  atender la solicitud de un cliente. Antes de borrar se pide confirmación. Al confirmar, el
  nombre y el WhatsApp se borran de inmediato, las citas pasadas quedan como "Cliente eliminado"
  y las citas futuras en estado "reservada" de ese cliente se cancelan. El aviso de privacidad
  DEBE explicar que el cliente puede pedir el borrado al negocio.

**Agenda del profesional**

- **FR-024**: El profesional DEBE ver su agenda del día y poder moverse a los días siguientes,
  con las citas ordenadas por hora mostrando hora, servicio, nombre del cliente y estado.
- **FR-025**: Cada cita DEBE tener uno de estos estados: "reservada", "atendido", "no llegó" o
  "cancelada". El profesional DEBE poder cambiar una cita reservada a cualquiera de los otros
  tres, y corregir un estado marcado por error. El sistema NO DEBE cambiar estados por su cuenta:
  una cita "reservada" cuya hora de fin ya pasó DEBE mostrarse con la etiqueta "Sin marcar" para
  que el profesional la marque.
- **FR-026**: Desde cada cita, el profesional DEBE poder abrir WhatsApp con el número del cliente
  y un mensaje ya escrito para confirmar o para recordar la cita, que incluye nombre del negocio,
  servicio, día y hora. El envío lo hace el profesional manualmente.

**Resumen del día**

- **FR-027**: El profesional DEBE ver un resumen del día con: número de citas (sin contar
  canceladas), número de atendidas, número de "no llegó", número de "Sin marcar" y total en pesos
  de las citas atendidas (según el precio guardado en cada cita).

**Página pública y experiencia**

- **FR-028**: La página pública DEBE mostrar el nombre del negocio, sus servicios activos con
  precio y duración, y la marca "Hecho con Negocio al Clic".
- **FR-029**: Todas las pantallas DEBEN estar en español de Colombia, diseñadas primero para
  celular, y cada mensaje de error DEBE decir qué pasó y qué hacer.

**Fuera de alcance**

- **FR-030**: Esta especificación NO incluye: varios profesionales, la opción "Cualquiera
  disponible", roles, comisiones, recordatorios automáticos, reportes semanales o mensuales,
  Google Calendar, planes de pago, ni cancelación o cambio de cita por parte del cliente.

### Key Entities *(include if feature involves data)*

- **Negocio**: el negocio del profesional. Nombre, enlace público único y dueño (la cuenta del
  profesional). En esta versión tiene un solo profesional, que es el dueño.
- **Servicio**: lo que el negocio ofrece. Nombre, precio en pesos (entero), duración en minutos y
  si está activo. Pertenece a un negocio.
- **Horario de atención**: para cada día de la semana, los rangos de hora en que se atiende.
  Pertenece a un negocio.
- **Bloqueo**: rango de tiempo en una fecha específica (o día completo) en que no se puede
  reservar, con nota opcional. Pertenece a un negocio.
- **Cliente**: persona que reserva. Solo nombre y número de WhatsApp, más el registro de que
  aceptó el aviso de privacidad y cuándo. Pertenece a un negocio. Sus datos personales se borran
  6 meses después de su última cita (FR-032) o de inmediato si el cliente lo pide (FR-033). En
  esta versión los datos del cliente se guardan dentro de cada cita, no como un registro aparte.
- **Cita**: reserva de un cliente para un servicio. Inicio y fin (hora de Colombia), precio y
  duración guardados al reservar, y estado (reservada, atendido, no llegó, cancelada; "Sin
  marcar" es solo una etiqueta para una cita reservada cuya hora ya pasó). Pertenece
  a un negocio y no puede cruzarse con otra cita activa del mismo profesional.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un cliente completa una reserva desde el celular en menos de 1 minuto desde que abre
  el enlace.
- **SC-002**: Un profesional nuevo deja su negocio listo para recibir reservas (cuenta, un
  servicio y horario semanal) en menos de 10 minutos.
- **SC-003**: En pruebas de reservas simultáneas sobre la misma hora, el 100 % de los casos deja
  una sola cita guardada y nunca quedan citas cruzadas en la agenda.
- **SC-004**: El 100 % de los casos de aceptación 1 a 6 de la historia 1 tienen al menos una
  prueba automática que pasa.
- **SC-005**: La página pública muestra las horas disponibles en menos de 3 segundos en un
  celular con conexión móvil lenta (3G).
- **SC-006**: El profesional cambia el estado de una cita o abre el mensaje de WhatsApp con un
  máximo de 2 toques desde su agenda.
- **SC-007**: El resumen del día coincide en el 100 % de los casos con el conteo manual de las
  citas y el total atendido.
- **SC-008**: Después de un mes de uso, los negocios piloto reportan cero turnos cruzados y menos
  ausencias que con el cuaderno o el chat.

## Assumptions

- Si un rango de atención empieza en una hora no redonda (ej.: 9:15), las horas candidatas se
  cuentan desde ese inicio (9:15, 9:45…).
- No hay tiempo de descanso automático entre citas; si el profesional lo necesita, lo maneja con
  la duración del servicio o con bloqueos.
- El cliente puede reservar desde ahora hasta 5 días hacia adelante y no hay anticipación mínima
  más allá de que la hora no haya pasado.
- El cliente no puede cancelar ni cambiar su cita desde la página; lo coordina por WhatsApp con el
  profesional, quien la cancela en su agenda.
- Se incluye el estado "cancelada" para que una cita que no se va a dar libere su horario; no es
  una función nueva sino lo mínimo para que la agenda refleje la realidad.
- El profesional ingresa con correo y contraseña, sin confirmar el correo durante el piloto (para
  no gastar el límite de correos del plan gratis); no se piden datos adicionales del negocio en
  esta versión (dirección, logo, etc.).
- Los días festivos de Colombia no se manejan automáticamente; el profesional los cierra con
  bloqueos de día completo.
- La reserva es para un solo servicio por cita.
- El dominio `agenda.negocioalclic.com` está disponible para publicar los enlaces de los negocios.
- Cada negocio es el responsable del tratamiento de los datos de sus clientes y Negocio al Clic
  actúa como encargado; Negocio al Clic provee un texto base del aviso de privacidad, y su
  redacción legal final queda fuera de esta especificación.
