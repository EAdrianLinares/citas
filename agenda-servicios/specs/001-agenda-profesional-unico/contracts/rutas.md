# Contrato: rutas de la interfaz

Dominio: `agenda.negocioalclic.com`. Aplicación de una sola página; Vercel reescribe toda ruta a
`index.html` (`vercel.json`). Todas las pantallas se diseñan primero para 360 px de ancho.

| Ruta | Quién | Pantalla | Historias |
|------|-------|----------|-----------|
| `/` | Todos | Presentación corta + botones "Crear mi agenda" y "Entrar" | US2 |
| `/registro` | Profesional | Correo, contraseña, nombre del negocio y enlace (con disponibilidad en vivo) | US2 |
| `/entrar` | Profesional | Iniciar sesión | US2 |
| `/recuperar` | Profesional | Recuperar contraseña | US2 |
| `/panel` | Profesional (sesión) | Agenda del día + resumen; flechas para otros días | US3, US5, US6 |
| `/panel/cita/:id` | Profesional | Detalle: estado, WhatsApp confirmar/recordar, borrar datos del cliente | US3, US5 |
| `/panel/servicios` | Profesional | Lista, crear, editar, desactivar | US2 |
| `/panel/horario` | Profesional | Horario semanal por día, uno o más rangos | US2 |
| `/panel/bloqueos` | Profesional | Crear y eliminar bloqueos | US4 |
| `/panel/negocio` | Profesional | Nombre, enlace y botón para copiar/compartir el enlace | US2 |
| `/privacidad` | Todos | Aviso de privacidad (Ley 1581) | US1 |
| `/:enlace` | Cliente | Servicio → día → hora → datos → confirmación; pie "Hecho con Negocio al Clic" | US1 |

- Rutas de `/panel` sin sesión redirigen a `/entrar`; con sesión pero sin negocio, a `/registro`.
- Enlaces reservados (no usables como negocio): `entrar`, `registro`, `recuperar`, `panel`,
  `privacidad`, `api`, `admin`, `ayuda`.
- Paleta: fondo/texto principal `#0F172A`, acción principal `#2563EB`, acentos `#22D3EE`.
