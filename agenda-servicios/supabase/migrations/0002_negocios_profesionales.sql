-- T013 · enlaces_reservados, negocios y profesionales, con su RLS, políticas y permisos.
-- data-model.md: enlaces_reservados.enlace; negocios.dueno_id, negocios.nombre, negocios.enlace;
-- profesionales.negocio_id, profesionales.nombre.

-- Enlaces que chocan con rutas de la app (research.md R11). Fuente única de la lista.
create table public.enlaces_reservados (
  enlace text primary key
);

insert into public.enlaces_reservados (enlace)
values ('entrar'), ('registro'), ('recuperar'), ('panel'), ('privacidad'), ('api'), ('admin'), ('ayuda');

alter table public.enlaces_reservados enable row level security;
-- Sin políticas ni permisos: solo la leen funciones y disparadores.

create table public.negocios (
  id uuid primary key default gen_random_uuid(),
  dueno_id uuid not null unique references auth.users (id) on delete cascade,
  nombre text not null
    constraint negocios_nombre_valido check (char_length(nombre) between 2 and 80 and nombre = btrim(nombre)),
  enlace text not null unique
    constraint negocios_enlace_valido check (
      char_length(enlace) between 3 and 50 and enlace ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    ),
  creado_en timestamptz not null default now()
);

create function public.validar_enlace_no_reservado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.enlaces_reservados r where r.enlace = new.enlace) then
    raise exception 'ENLACE_RESERVADO' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger negocios_enlace_no_reservado
before insert or update of enlace on public.negocios
for each row execute function public.validar_enlace_no_reservado();

alter table public.negocios enable row level security;

create policy negocios_ver_propio on public.negocios
  for select to authenticated
  using (dueno_id = (select auth.uid()));

create policy negocios_editar_propio on public.negocios
  for update to authenticated
  using (dueno_id = (select auth.uid()))
  with check (dueno_id = (select auth.uid()));

grant select on public.negocios to authenticated;
grant update (nombre, enlace) on public.negocios to authenticated;
-- INSERT solo vía crear_negocio (contracts/rpc.md, fase 7).

create table public.profesionales (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  nombre text not null
    constraint profesionales_nombre_valido check (char_length(nombre) between 1 and 80),
  creado_en timestamptz not null default now(),
  -- Permite claves foráneas compuestas que garantizan que profesional y negocio coinciden.
  constraint profesionales_id_negocio_unico unique (id, negocio_id)
);

create index profesionales_negocio_idx on public.profesionales (negocio_id);

alter table public.profesionales enable row level security;

create policy profesionales_ver_propios on public.profesionales
  for select to authenticated
  using (negocio_id in (select n.id from public.negocios n where n.dueno_id = (select auth.uid())));

grant select on public.profesionales to authenticated;
