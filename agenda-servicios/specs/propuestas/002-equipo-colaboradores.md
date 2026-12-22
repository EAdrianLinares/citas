# Propuesta para la especificación 002: equipo y colaboradores

**Estado**: idea anotada el 2026-12-22. Se especifica con `/speckit-specify` **después** de publicar
el piloto de la especificación 001 (constitución, Principio VII; spec 001, FR-030).

## Idea

- Solo la cuenta principal del negocio (el dueño) se registra y confirma su correo.
- El dueño tiene un módulo para **crear colaboradores**, cambiar sus datos y contraseñas, y
  desactivarlos. Solo puede gestionar a los de su propio equipo.
- Base para el plan de pago: **cobrar por usuario** (colaborador) cuando el producto escale.

## Preguntas por responder al especificar

1. ¿Los colaboradores **atienden citas propias** (cada uno con su agenda y horario, y el cliente
   elige con quién reserva) o solo **ayudan a gestionar** la agenda del negocio (recepción)?
2. ¿Qué puede hacer y ver un colaborador? ¿Todas las citas o solo las suyas? ¿Precios y total
   del día? ¿Servicios, horario, enlace del negocio?
3. Si el dueño fija la contraseña, ¿el colaborador debe cambiarla en su primer ingreso?
   (Recomendado por seguridad y Ley 1581.)
4. ¿Cobro por colaborador por mes? ¿La especificación 002 incluye el pago o solo un límite de
   usuarios por plan?
5. ¿Qué pasa con las citas de un colaborador que se desactiva?

## Impacto técnico conocido (de la especificación 001)

- Hoy rige "una cuenta = un negocio = un profesional": `negocios.dueno_id` es único y todas las
  políticas RLS comparan `negocios.dueno_id = auth.uid()`. Hace falta una tabla de miembros con
  rol (dueño / colaborador) y reescribir las políticas de todas las tablas.
- Crear cuentas con contraseña para otros no se puede hacer desde el navegador: requiere una
  función en el servidor (Supabase Edge Function con la llave de servicio, `auth.admin`).
- El modelo ya separa `profesionales` de `negocios`, y la exclusión de citas es por profesional;
  eso facilita agendas por colaborador. `crear_reserva` y `disponibilidad_publica` hoy toman
  "el único profesional" del negocio y tendrían que recibir el profesional elegido.
- El correo de Supabase gratis solo entrega a los miembros del equipo de la organización en
  Supabase y unos pocos por hora: la confirmación del correo del dueño necesita SMTP propio
  (ver T082 en la especificación 001).
