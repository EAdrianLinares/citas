-- T035 · Funciones públicas de lectura para la página del negocio (contracts/rpc.md).
-- SECURITY DEFINER: el visitante no lee tablas; solo recibe lo que estas funciones devuelven,
-- sin nombres ni teléfonos de clientes (Principio III, Ley 1581).
-- `set timezone` hace que fechas y horas salgan en hora de Colombia ('…-05:00').

create function public.negocio_publico(p_enlace text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set timezone = 'America/Bogota'
as $$
declare
  v_negocio public.negocios%rowtype;
begin
  select * into v_negocio from public.negocios n where n.enlace = p_enlace;
  if not found then
    raise exception 'NEGOCIO_NO_EXISTE' using errcode = 'P0001';
  end if;

  return jsonb_build_object(
    'nombre', v_negocio.nombre,
    'enlace', v_negocio.enlace,
    'tiene_horario', exists (
      select 1 from public.horario_semanal h where h.negocio_id = v_negocio.id
    ),
    'servicios', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'id', s.id,
                 'nombre', s.nombre,
                 'precio_cop', s.precio_cop,
                 'duracion_min', s.duracion_min
               )
               order by s.nombre, s.id
             )
      from public.servicios s
      where s.negocio_id = v_negocio.id and s.activo
    ), '[]'::jsonb)
  );
end;
$$;

create function public.disponibilidad_publica(p_enlace text, p_fecha date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set timezone = 'America/Bogota'
as $$
declare
  v_negocio_id uuid;
  v_profesional_id uuid;
  v_hoy date := (now() at time zone 'America/Bogota')::date;
  v_dia tstzrange;
begin
  select n.id into v_negocio_id from public.negocios n where n.enlace = p_enlace;
  if not found then
    raise exception 'NEGOCIO_NO_EXISTE' using errcode = 'P0001';
  end if;

  if p_fecha is null or p_fecha < v_hoy or p_fecha > v_hoy + 30 then
    raise exception 'FECHA_FUERA_DE_RANGO' using errcode = 'P0001';
  end if;

  -- Versión gratis: un solo profesional por negocio (FR-030).
  select p.id into v_profesional_id
  from public.profesionales p
  where p.negocio_id = v_negocio_id
  order by p.creado_en, p.id
  limit 1;

  -- El día completo en hora de Colombia: [00:00, 00:00 del día siguiente).
  v_dia := tstzrange(
    p_fecha::timestamp at time zone 'America/Bogota',
    (p_fecha + 1)::timestamp at time zone 'America/Bogota',
    '[)'
  );

  return jsonb_build_object(
    'fecha', p_fecha,
    'ahora', now(),
    'rangos_atencion', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'inicio', (p_fecha + lower(h.rango)) at time zone 'America/Bogota',
                 'fin', (p_fecha + upper(h.rango)) at time zone 'America/Bogota'
               )
               order by lower(h.rango)
             )
      from public.horario_semanal h
      where h.profesional_id = v_profesional_id
        and h.dia_semana = extract(dow from p_fecha)::smallint
    ), '[]'::jsonb),
    'bloqueos', coalesce((
      select jsonb_agg(
               jsonb_build_object('inicio', lower(b.rango), 'fin', upper(b.rango))
               order by lower(b.rango)
             )
      from public.bloqueos b
      where b.profesional_id = v_profesional_id and b.rango && v_dia
    ), '[]'::jsonb),
    'ocupados', coalesce((
      select jsonb_agg(
               jsonb_build_object('inicio', lower(c.rango), 'fin', upper(c.rango))
               order by lower(c.rango)
             )
      from public.citas c
      where c.profesional_id = v_profesional_id
        and c.estado <> 'cancelada'
        and c.rango && v_dia
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.negocio_publico(text) from public;
revoke execute on function public.disponibilidad_publica(text, date) from public;
grant execute on function public.negocio_publico(text) to anon, authenticated;
grant execute on function public.disponibilidad_publica(text, date) to anon, authenticated;
