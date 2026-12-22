-- T063 · crear_negocio y enlace_disponible (contracts/rpc.md, research.md R11).
-- Ambas leen la tabla enlaces_reservados, la misma que aplica el disparador de negocios.
-- data-model.md: enlaces_reservados.enlace; negocios.dueno_id, negocios.nombre, negocios.enlace;
-- profesionales.nombre.

-- Interna: siguiente enlace libre a partir de uno dado ('x' → 'x-2', 'x-3'…), máximo 50.
create function public.sugerir_enlace(p_enlace text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_n integer := 2;
  v_base text;
  v_candidato text;
begin
  loop
    v_base := rtrim(left(p_enlace, 50 - char_length('-' || v_n)), '-');
    v_candidato := v_base || '-' || v_n;
    exit when not exists (select 1 from public.negocios n where n.enlace = v_candidato)
          and not exists (select 1 from public.enlaces_reservados r where r.enlace = v_candidato);
    v_n := v_n + 1;
  end loop;
  return v_candidato;
end;
$$;

revoke execute on function public.sugerir_enlace(text) from public, anon, authenticated;

-- Pública: { disponible: true } o { disponible: false, motivo, sugerencia? }.
create function public.enlace_disponible(p_enlace text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_enlace is null
     or char_length(p_enlace) not between 3 and 50
     or p_enlace !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    return jsonb_build_object('disponible', false, 'motivo', 'ENLACE_INVALIDO');
  end if;
  if exists (select 1 from public.enlaces_reservados r where r.enlace = p_enlace) then
    return jsonb_build_object('disponible', false, 'motivo', 'ENLACE_RESERVADO',
                              'sugerencia', public.sugerir_enlace(p_enlace));
  end if;
  if exists (select 1 from public.negocios n where n.enlace = p_enlace) then
    return jsonb_build_object('disponible', false, 'motivo', 'ENLACE_EN_USO',
                              'sugerencia', public.sugerir_enlace(p_enlace));
  end if;
  return jsonb_build_object('disponible', true);
end;
$$;

revoke execute on function public.enlace_disponible(text) from public;
grant execute on function public.enlace_disponible(text) to anon, authenticated;

-- Del profesional: crea su negocio y su único profesional en una transacción.
-- ENLACE_EN_USO lleva la sugerencia en el detalle del error.
create function public.crear_negocio(p_nombre text, p_enlace text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := (select auth.uid());
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_negocio_id uuid;
begin
  if v_usuario is null then
    raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end if;

  -- Una cuenta, un negocio. El candado evita dos negocios si el registro se envía dos veces.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('crear_negocio:' || v_usuario::text));
  if exists (select 1 from public.negocios n where n.dueno_id = v_usuario) then
    raise exception 'YA_TIENE_NEGOCIO' using errcode = 'P0001';
  end if;

  if char_length(v_nombre) not between 2 and 80 then
    raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end if;

  if p_enlace is null
     or char_length(p_enlace) not between 3 and 50
     or p_enlace !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'ENLACE_INVALIDO' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.enlaces_reservados r where r.enlace = p_enlace) then
    raise exception 'ENLACE_RESERVADO' using errcode = 'P0001';
  end if;

  begin
    insert into public.negocios (dueno_id, nombre, enlace)
    values (v_usuario, v_nombre, p_enlace)
    returning id into v_negocio_id;
  exception when unique_violation then
    raise exception 'ENLACE_EN_USO' using errcode = 'P0001', detail = public.sugerir_enlace(p_enlace);
  end;

  insert into public.profesionales (negocio_id, nombre) values (v_negocio_id, v_nombre);

  return jsonb_build_object('negocio_id', v_negocio_id, 'enlace', p_enlace);
end;
$$;

revoke execute on function public.crear_negocio(text, text) from public;
grant execute on function public.crear_negocio(text, text) to authenticated;
