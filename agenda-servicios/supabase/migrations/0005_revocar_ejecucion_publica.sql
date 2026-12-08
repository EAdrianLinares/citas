-- Corrección de 0001 (hallazgo de tests/bd/rls.test.ts al aplicar en la nube):
-- Postgres concede EXECUTE a PUBLIC sobre toda función nueva por una regla GLOBAL. Un
-- "alter default privileges in schema public revoke ... from public" no puede quitar una regla
-- global, así que validar_enlace_no_reservado quedó ejecutable por anon y authenticated.

-- Regla global para las funciones que cree este rol de aquí en adelante.
alter default privileges revoke execute on functions from public;

-- Función ya creada en 0002 (solo la usa el disparador; nadie la ejecuta directamente).
revoke execute on function public.validar_enlace_no_reservado() from public, anon, authenticated;

-- Nota: los constructores del tipo timerange (timerange, timemultirange) los crea supabase_admin
-- con EXECUTE para todos y este rol no puede revocarlos. Solo arman valores de rango y no leen
-- ni escriben datos; quedan como excepción documentada en contracts/rpc.md.
