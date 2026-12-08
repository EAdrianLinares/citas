-- T012 · Base: extensiones, tipos y permisos por defecto.
-- data-model.md: Tipos estado_cita, timerange; "Reglas de aplicación" en Permisos.
-- research.md R11c: Supabase da por defecto permisos a anon/authenticated sobre lo que se crea en
-- public. Se quitan aquí y cada tabla o función da los suyos en su propia migración.

create extension if not exists btree_gist with schema extensions;

-- Permisos por defecto para objetos futuros creados por este rol.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated, public;

create type public.estado_cita as enum ('reservada', 'atendida', 'no_llego', 'cancelada');

comment on type public.estado_cita is
  'Etiquetas en pantalla: Reservada, Atendido, No llegó, Cancelada. "Sin marcar" no es un estado.';

-- Rango de horas del día para el horario semanal, [inicio, fin).
create type public.timerange as range (subtype = time);

-- Objetos que ya existan en public (incluidos los constructores de los tipos de arriba).
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from anon, authenticated, public;
