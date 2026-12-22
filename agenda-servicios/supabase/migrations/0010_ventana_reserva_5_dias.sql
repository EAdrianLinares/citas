-- Cambio de FR-015 (2026-12-22, a pedido del usuario): el cliente reserva desde hoy hasta hoy + 5
-- días, no 30. Se reemplazan las dos funciones que validan la ventana; el resto queda igual que en
-- 0006 y 0007. `create or replace` conserva los permisos de ejecución ya dados.

create or replace function public.disponibilidad_publica(p_enlace text, p_fecha date)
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

  if p_fecha is null or p_fecha < v_hoy or p_fecha > v_hoy + 5 then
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

create or replace function public.crear_reserva(
  p_enlace text,
  p_servicio_id uuid,
  p_inicio timestamptz,
  p_nombre text,
  p_whatsapp text,
  p_acepta_privacidad boolean,
  p_solicitud_id uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
set timezone = 'America/Bogota'
as $$
declare
  v_negocio public.negocios%rowtype;
  v_servicio public.servicios%rowtype;
  v_profesional_id uuid;
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_digitos text := regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g');
  v_whatsapp text;
  v_hoy date := (now() at time zone 'America/Bogota')::date;
  v_fecha date;
  v_rango tstzrange;
  v_cita public.citas%rowtype;
begin
  -- 1. Negocio
  select * into v_negocio from public.negocios n where n.enlace = p_enlace;
  if not found then
    raise exception 'NEGOCIO_NO_EXISTE' using errcode = 'P0001';
  end if;

  -- 2. Servicio activo del negocio
  select * into v_servicio
  from public.servicios s
  where s.id = p_servicio_id and s.negocio_id = v_negocio.id and s.activo;
  if not found then
    raise exception 'SERVICIO_NO_DISPONIBLE' using errcode = 'P0001';
  end if;

  -- 3. Datos del cliente (misma regla que src/dominio/whatsapp.ts)
  v_whatsapp := case when char_length(v_digitos) = 10 then '57' || v_digitos else v_digitos end;
  if char_length(v_nombre) not between 1 and 80
     or v_whatsapp !~ '^573[0-9]{9}$'
     or p_inicio is null
     or p_solicitud_id is null then
    raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end if;

  -- 4. Aviso de privacidad
  if p_acepta_privacidad is not true then
    raise exception 'PRIVACIDAD_NO_ACEPTADA' using errcode = 'P0001';
  end if;

  -- Versión gratis: un solo profesional por negocio (FR-030).
  select p.id into v_profesional_id
  from public.profesionales p
  where p.negocio_id = v_negocio.id
  order by p.creado_en, p.id
  limit 1;

  -- Candado del profesional: reservas y bloqueos de este profesional van en fila.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_profesional_id::text));

  -- 5. Reintento de la misma solicitud: devuelve la cita ya creada.
  select * into v_cita
  from public.citas c
  where c.solicitud_id = p_solicitud_id and c.negocio_id = v_negocio.id;
  if found then
    return jsonb_build_object(
      'cita_id', v_cita.id,
      'negocio', v_negocio.nombre,
      'servicio', v_cita.servicio_nombre,
      'inicio', lower(v_cita.rango),
      'fin', upper(v_cita.rango),
      'precio_cop', v_cita.precio_cop
    );
  end if;

  -- 6. Hora pasada
  if p_inicio <= now() then
    raise exception 'HORA_PASADA' using errcode = 'P0001';
  end if;

  -- 7. Desde hoy hasta hoy + 5 días (hora de Colombia)
  v_fecha := (p_inicio at time zone 'America/Bogota')::date;
  if v_fecha < v_hoy or v_fecha > v_hoy + 5 then
    raise exception 'FECHA_FUERA_DE_RANGO' using errcode = 'P0001';
  end if;

  v_rango := tstzrange(p_inicio, p_inicio + make_interval(mins => v_servicio.duracion_min), '[)');

  -- 8. En la cuadrícula de 30 min de un rango de atención y el servicio completo cabe en él.
  if not exists (
    select 1
    from public.horario_semanal h,
         lateral (select (v_fecha + lower(h.rango)) at time zone 'America/Bogota' as inicio,
                         (v_fecha + upper(h.rango)) at time zone 'America/Bogota' as fin) r
    where h.profesional_id = v_profesional_id
      and h.dia_semana = extract(dow from v_fecha)::smallint
      and p_inicio >= r.inicio
      and upper(v_rango) <= r.fin
      and mod(extract(epoch from (p_inicio - r.inicio))::numeric, 1800) = 0
  ) then
    raise exception 'FUERA_DE_HORARIO' using errcode = 'P0001';
  end if;

  -- 9. Bloqueos
  if exists (
    select 1 from public.bloqueos b
    where b.profesional_id = v_profesional_id and b.rango && v_rango
  ) then
    raise exception 'HORA_NO_DISPONIBLE' using errcode = 'P0001';
  end if;

  -- 10. Máximo 2 citas pendientes por WhatsApp en el negocio (FR-031)
  if (
    select count(*)
    from public.citas c
    where c.negocio_id = v_negocio.id
      and c.cliente_whatsapp = v_whatsapp
      and c.estado = 'reservada'
      and lower(c.rango) > now()
  ) >= 2 then
    raise exception 'LIMITE_CITAS' using errcode = 'P0001';
  end if;

  -- 11. Guardar; la exclusión impide cruces con otras citas activas.
  begin
    insert into public.citas (
      negocio_id, profesional_id, servicio_id, servicio_nombre, rango, duracion_min, precio_cop,
      cliente_nombre, cliente_whatsapp, privacidad_aceptada_en, solicitud_id
    ) values (
      v_negocio.id, v_profesional_id, v_servicio.id, v_servicio.nombre, v_rango,
      v_servicio.duracion_min, v_servicio.precio_cop, v_nombre, v_whatsapp, now(), p_solicitud_id
    )
    returning * into v_cita;
  exception when exclusion_violation then
    raise exception 'HORA_NO_DISPONIBLE' using errcode = 'P0001';
  end;

  return jsonb_build_object(
    'cita_id', v_cita.id,
    'negocio', v_negocio.nombre,
    'servicio', v_cita.servicio_nombre,
    'inicio', lower(v_cita.rango),
    'fin', upper(v_cita.rango),
    'precio_cop', v_cita.precio_cop
  );
end;
$$;
