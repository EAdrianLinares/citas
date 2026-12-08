<!--
Sync Impact Report
- Cambio de versión: 1.0.0 → 1.1.0 (MENOR: se amplía la guía del Principio VI y de las
  restricciones técnicas; se aclara el Principio III en las puertas de calidad)
- Principios modificados:
  - VI. Simple y sin costos: excepción temporal de hosting durante el piloto sin cobro
- Secciones modificadas:
  - Restricciones técnicas (Frontend): plan gratis de Vercel solo durante el piloto sin cobro
  - Flujo de desarrollo y puertas de calidad: RLS, políticas y permisos en cada migración
- Secciones agregadas / eliminadas: ninguna
- Motivo: el plan gratis (Hobby) de Vercel no permite uso comercial, lo que chocaba con el
  Principio VI; hallazgos D1 y D2 del análisis de la spec 001 (2026-12-08)
- Plantillas dependientes: no se modifican (leen la constitución al ejecutarse)
- TODO pendientes: ninguno
-->

# Constitución de Agenda de servicios (Negocio al Clic)

Agenda de servicios es una agenda de citas en línea para negocios de servicios, empezando por
barberías en Colombia. Esta constitución fija las reglas que toda especificación, plan, tarea y
línea de código del proyecto DEBE cumplir.

## Core Principles

### I. Idioma y claridad

- Toda la interfaz DEBE estar en español de Colombia, con palabras sencillas y sin tecnicismos.
- Cada mensaje de error DEBE decir qué pasó y qué puede hacer la persona para resolverlo
  (ej.: "Ese horario ya está ocupado. Elige otra hora."). NO DEBEN mostrarse códigos, nombres de
  tablas ni mensajes técnicos al usuario.
- Los textos visibles para el usuario se revisan como parte de cada entrega.

**Razón**: los dueños de barberías y sus clientes usan la app desde el celular, con poco tiempo y
sin conocimientos técnicos; un texto confuso es una cita perdida.

### II. Primero el celular

- Cada pantalla DEBE diseñarse primero para celular (ancho mínimo de referencia: 360 px) y
  después adaptarse a computador.
- Las pantallas DEBEN funcionar bien en pantallas pequeñas y conexiones lentas: carga liviana,
  sin recursos pesados innecesarios, y estados claros de "cargando" y "sin conexión".
- Los botones y campos DEBEN ser fáciles de tocar con el dedo.

**Razón**: la mayoría de clientes reserva desde el celular, muchas veces con datos móviles.

### III. La base de datos protege las reglas

- Las reglas importantes NO DEBEN depender solo de la pantalla; la base de datos es la última
  defensa.
- La base de datos DEBE impedir citas cruzadas del mismo profesional mediante una restricción de
  exclusión sobre el rango de horas de la cita.
- Cada negocio DEBE poder ver y modificar únicamente sus propios datos, mediante seguridad por
  filas (RLS) por negocio activa en toda tabla con datos de negocio.
- Toda tabla nueva DEBE nacer con RLS activado y sus políticas definidas en la misma migración.

**Razón**: aunque la pantalla falle o alguien la evite, nunca deben existir dos citas encimadas ni
un negocio viendo datos de otro.

### IV. Hora y dinero de Colombia

- Todas las horas DEBEN manejarse y mostrarse en la zona horaria `America/Bogota`. En la base de
  datos los momentos se guardan con zona horaria (`timestamptz`); la conversión para mostrar se
  hace siempre a `America/Bogota`, sin depender de la zona del dispositivo.
- Los precios DEBEN guardarse como números enteros en pesos colombianos (COP), sin decimales, y
  mostrarse con el formato colombiano: `$30.000`.

**Razón**: errores de zona horaria o de formato de dinero generan citas a la hora equivocada y
cobros confusos.

### V. Pruebas primero en las reglas del negocio

- El cálculo de horas disponibles, bloqueos, duración de servicios y comisiones DEBE escribirse
  con pruebas automáticas antes del código (prueba que falla → código → prueba que pasa).
- Cada caso de aceptación de una especificación DEBE convertirse en al menos una prueba
  automática.
- Las reglas del negocio DEBEN vivir en funciones puras y separadas de la pantalla para poder
  probarse con Vitest.

**Razón**: estas reglas deciden si una cita es válida y cuánto se le paga a cada profesional; un
error ahí afecta dinero y confianza.

### VI. Simple y sin costos

- Solo se usa lo necesario y lo que cabe en los planes gratuitos de los servicios elegidos.
- **Excepción de hosting durante el piloto**: mientras no se cobre a ningún negocio, el frontend
  puede publicarse en el plan gratis de Vercel. Antes del primer cobro DEBE pasarse al plan Pro
  de Vercel o a un hosting estático gratis que permita uso comercial, mediante una enmienda de
  esta constitución.
- NO DEBEN agregarse librerías ni servicios pagos sin una razón clara, escrita en el plan de la
  especificación.
- Ante dos soluciones, se elige la más sencilla que funcione.

**Razón**: el producto debe poder operar sin costos fijos mientras valida su mercado.

### VII. Avance por partes

- Cada especificación DEBE entregar algo usable por sí sola.
- NO DEBE construirse nada que no esté en la especificación actual.
- Las funciones de pago (varios profesionales, recordatorios automáticos, reportes avanzados,
  Google Calendar) quedan para especificaciones posteriores y NO DEBEN adelantarse.

**Razón**: entregar en partes pequeñas permite probar con negocios reales y evitar trabajo que
nadie usa.

### VIII. Datos de clientes mínimos y protegidos

- Del cliente final solo se piden **nombre** y **número de WhatsApp**. Pedir cualquier otro dato
  requiere enmendar esta constitución.
- Los datos personales DEBEN tratarse conforme a la Ley 1581 de 2012 (protección de datos
  personales de Colombia): aviso de privacidad y autorización del titular al reservar, uso solo
  para gestionar sus citas, y acceso limitado al negocio correspondiente (ver Principio III).

**Razón**: menos datos significa menos riesgo, más confianza y cumplimiento de la ley.

## Restricciones técnicas

Estas decisiones son fijas; cambiarlas requiere enmendar la constitución:

- **Frontend**: Vite + React + TypeScript, desplegado en Vercel (plan gratis solo durante el
  piloto sin cobro; ver Principio VI).
- **Base de datos, autenticación y seguridad**: Supabase (PostgreSQL), con RLS y restricciones en
  la base de datos según el Principio III.
- **Pruebas**: Vitest.
- **Google Calendar**: nunca es la base de datos ni la fuente de verdad de las citas; solo puede
  ser un extra opcional de sincronización, en una especificación posterior.
- **Colores de marca**: `#0F172A` (azul oscuro), `#2563EB` (azul) y `#22D3EE` (cian). La interfaz
  DEBE usar esta paleta y mantener contraste legible.

## Flujo de desarrollo y puertas de calidad

- Cada especificación sigue el flujo de Spec Kit: especificar → aclarar → planear → tareas →
  implementar.
- Todo plan DEBE incluir una revisión explícita contra cada principio de esta constitución
  ("Constitution Check"); cualquier excepción se justifica por escrito.
- Antes de dar por terminada una especificación:
  - Todas las pruebas de Vitest pasan, incluidas las de cada caso de aceptación.
  - Las tablas nuevas tienen RLS y las reglas críticas tienen restricción en la base de datos.
  - Cada migración que crea una tabla define en el mismo archivo su RLS, sus políticas y sus
    permisos; cada función de base de datos da permiso de ejecución solo a los roles que la
    necesitan.
  - Las pantallas se revisaron en celular y los textos están en español claro.
  - No se agregaron dependencias ni servicios pagos sin justificación escrita.

## Governance

- Esta constitución está por encima de cualquier otra decisión, práctica o documento del
  proyecto. Si hay conflicto, gana la constitución.
- Cambiarla requiere explicar el motivo por escrito y actualizar la versión y la fecha de última
  enmienda.
- Versionado semántico:
  - **MAYOR**: se elimina o redefine un principio de forma incompatible.
  - **MENOR**: se agrega un principio o sección, o se amplía de forma importante una guía.
  - **PARCHE**: aclaraciones, redacción o correcciones sin cambio de significado.
- Cada plan, revisión de código y entrega DEBE verificar el cumplimiento de esta constitución.

**Version**: 1.1.0 | **Ratified**: 2026-12-08 | **Last Amended**: 2026-12-08
