-- T014 · servicios y horario_semanal, con su RLS, políticas y permisos.
-- data-model.md: servicios.negocio_id, servicios.nombre, servicios.precio_cop,
-- servicios.duracion_min, servicios.activo; horario_semanal.negocio_id,
-- horario_semanal.profesional_id, horario_semanal.dia_semana, horario_semanal.rango.

create table public.servicios (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  nombre text not null
    constraint servicios_nombre_valido check (char_length(btrim(nombre)) between 1 and 60),
  precio_cop integer not null
    constraint servicios_precio_valido check (precio_cop >= 0),
  duracion_min integer not null
    constraint servicios_duracion_valida check (duracion_min between 5 and 480),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  constraint servicios_id_negocio_unico unique (id, negocio_id)
);

create index servicios_negocio_idx on public.servicios (negocio_id);

alter table public.servicios enable row level security;

create policy servicios_ver_propios on public.servicios
  for select to authenticated
  using (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())));

create policy servicios_crear_propios on public.servicios
  for insert to authenticated
  with check (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())));

create policy servicios_editar_propios on public.servicios
  for update to authenticated
  using (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())))
  with check (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())));

grant select, insert, update on public.servicios to authenticated;
-- Sin DELETE: un servicio con citas se desactiva (activo = false).

create table public.horario_semanal (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  profesional_id uuid not null,
  dia_semana smallint not null
    constraint horario_dia_valido check (dia_semana between 0 and 6), -- 0 = domingo
  rango public.timerange not null
    constraint horario_rango_valido check (
      not isempty(rango) and lower_inc(rango) and not upper_inc(rango)
      and not lower_inf(rango) and not upper_inf(rango)
    ),
  constraint horario_profesional_del_negocio
    foreign key (profesional_id, negocio_id)
    references public.profesionales (id, negocio_id) on delete cascade,
  constraint horario_sin_cruces
    exclude using gist (profesional_id with =, dia_semana with =, rango with &&)
);

alter table public.horario_semanal enable row level security;

create policy horario_ver_propio on public.horario_semanal
  for select to authenticated
  using (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())));

create policy horario_crear_propio on public.horario_semanal
  for insert to authenticated
  with check (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())));

create policy horario_editar_propio on public.horario_semanal
  for update to authenticated
  using (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())))
  with check (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())));

create policy horario_borrar_propio on public.horario_semanal
  for delete to authenticated
  using (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())));

grant select, insert, update, delete on public.horario_semanal to authenticated;
