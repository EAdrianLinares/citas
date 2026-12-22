-- T073 · Un bloqueo no puede cruzarse con una cita no cancelada (FR-010, research.md R2).
-- data-model.md: bloqueos.rango, bloqueos.profesional_id.
-- Toma el mismo candado por profesional que crear_reserva, así una reserva y un bloqueo
-- simultáneos sobre el mismo rango van en fila y nunca quedan los dos.
-- El error lleva en `detail` el inicio de la primera cita en conflicto (ISO, UTC) para que la
-- pantalla diga "Hay una cita a las {hora}…".

create or replace function public.revisar_bloqueo_sin_citas()
returns trigger
language plpgsql
security definer
set search_path = ''
set timezone = 'America/Bogota'
as $$
declare
  v_inicio timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext(new.profesional_id::text));

  select lower(c.rango) into v_inicio
  from public.citas c
  where c.profesional_id = new.profesional_id
    and c.estado <> 'cancelada'
    and c.rango && new.rango
  order by lower(c.rango)
  limit 1;

  if v_inicio is not null then
    raise exception 'BLOQUEO_CON_CITAS'
      using errcode = 'P0001',
            detail = to_char(v_inicio at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
  end if;

  return new;
end;
$$;

revoke execute on function public.revisar_bloqueo_sin_citas() from public, anon, authenticated;

create trigger bloqueos_sin_citas
  before insert or update of rango, profesional_id on public.bloqueos
  for each row execute function public.revisar_bloqueo_sin_citas();
