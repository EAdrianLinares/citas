-- T015 · bloqueos y citas, con su RLS, políticas y permisos.
-- data-model.md: bloqueos.negocio_id, bloqueos.profesional_id, bloqueos.rango, bloqueos.nota;
-- citas.negocio_id, citas.profesional_id, citas.servicio_id, citas.servicio_nombre, citas.rango,
-- citas.duracion_min, citas.precio_cop, citas.cliente_nombre, citas.cliente_whatsapp,
-- citas.privacidad_aceptada_en, citas.datos_borrados_en, citas.estado, citas.solicitud_id.
-- El disparador que impide bloqueos sobre citas llega en la fase 8 (T073).

create table public.bloqueos (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  profesional_id uuid not null,
  rango tstzrange not null
    constraint bloqueos_rango_valido check (
      not isempty(rango) and lower_inc(rango) and not upper_inc(rango)
      and not lower_inf(rango) and not upper_inf(rango)
    ),
  nota text
    constraint bloqueos_nota_valida check (nota is null or char_length(nota) <= 80),
  creado_en timestamptz not null default now(),
  constraint bloqueos_profesional_del_negocio
    foreign key (profesional_id, negocio_id)
    references public.profesionales (id, negocio_id) on delete cascade
);

create index bloqueos_profesional_rango_idx on public.bloqueos using gist (profesional_id, rango);

alter table public.bloqueos enable row level security;

create policy bloqueos_ver_propios on public.bloqueos
  for select to authenticated
  using (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())));

create policy bloqueos_crear_propios on public.bloqueos
  for insert to authenticated
  with check (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())));

create policy bloqueos_borrar_propios on public.bloqueos
  for delete to authenticated
  using (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())));

grant select, insert, delete on public.bloqueos to authenticated;

create table public.citas (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  profesional_id uuid not null,
  servicio_id uuid not null,
  servicio_nombre text not null
    constraint citas_servicio_nombre_valido check (char_length(servicio_nombre) between 1 and 60),
  rango tstzrange not null
    constraint citas_rango_valido check (
      not isempty(rango) and lower_inc(rango) and not upper_inc(rango)
      and not lower_inf(rango) and not upper_inf(rango)
    ),
  duracion_min integer not null
    constraint citas_duracion_valida check (duracion_min between 5 and 480),
  precio_cop integer not null
    constraint citas_precio_valido check (precio_cop >= 0),
  cliente_nombre text
    constraint citas_cliente_nombre_valido check (
      cliente_nombre is null or char_length(cliente_nombre) between 1 and 80
    ),
  cliente_whatsapp text
    constraint citas_cliente_whatsapp_valido check (
      cliente_whatsapp is null or cliente_whatsapp ~ '^573[0-9]{9}$'
    ),
  privacidad_aceptada_en timestamptz,
  datos_borrados_en timestamptz,
  estado public.estado_cita not null default 'reservada',
  solicitud_id uuid not null unique,
  creado_en timestamptz not null default now(),
  constraint citas_duracion_coincide check (
    upper(rango) - lower(rango) = make_interval(mins => duracion_min)
  ),
  constraint citas_datos_cliente check (
    (datos_borrados_en is null and cliente_nombre is not null
      and cliente_whatsapp is not null and privacidad_aceptada_en is not null)
    or
    (datos_borrados_en is not null and cliente_nombre is null
      and cliente_whatsapp is null and privacidad_aceptada_en is null)
  ),
  constraint citas_profesional_del_negocio
    foreign key (profesional_id, negocio_id)
    references public.profesionales (id, negocio_id) on delete cascade,
  constraint citas_servicio_del_negocio
    foreign key (servicio_id, negocio_id)
    references public.servicios (id, negocio_id),
  -- Garantía final contra citas cruzadas y reservas simultáneas (FR-020, research.md R1).
  constraint citas_sin_cruces
    exclude using gist (profesional_id with =, rango with &&)
    where (estado <> 'cancelada'::public.estado_cita)
);

create index citas_negocio_whatsapp_idx on public.citas (negocio_id, cliente_whatsapp);
create index citas_profesional_inicio_idx on public.citas (profesional_id, lower(rango));

alter table public.citas enable row level security;

create policy citas_ver_propias on public.citas
  for select to authenticated
  using (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())));

create policy citas_editar_propias on public.citas
  for update to authenticated
  using (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())))
  with check (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())));

grant select on public.citas to authenticated;
grant update (estado) on public.citas to authenticated;
-- Las citas solo se crean con crear_reserva (fase 4) y los datos del cliente solo se borran con
-- borrar_datos_cliente (fase 5).
