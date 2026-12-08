-- T017 · Datos de prueba SOLO para la base local (`npx supabase db reset`).
-- `supabase db push` no aplica este archivo al proyecto real.
--
-- Usuario: dueno@prueba.local / clave-de-prueba-123
-- Negocio: Barbería El Parche → /barberia-el-parche

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values (
  '00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111',
  'authenticated', 'authenticated', 'dueno@prueba.local',
  extensions.crypt('clave-de-prueba-123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
);

insert into auth.identities (
  id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
) values (
  gen_random_uuid(), '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111',
  '{"sub":"11111111-1111-1111-1111-111111111111","email":"dueno@prueba.local"}',
  'email', now(), now(), now()
);

insert into public.negocios (id, dueno_id, nombre, enlace) values (
  '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111',
  'Barbería El Parche', 'barberia-el-parche'
);

insert into public.profesionales (id, negocio_id, nombre) values (
  '33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222',
  'Barbería El Parche'
);

insert into public.servicios (negocio_id, nombre, precio_cop, duracion_min) values
  ('22222222-2222-2222-2222-222222222222', 'Corte clásico', 30000, 30),
  ('22222222-2222-2222-2222-222222222222', 'Corte y barba', 45000, 60);

-- Lunes (1) a sábado (6): 9:00–12:00 y 14:00–19:00. Domingo (0) cerrado.
insert into public.horario_semanal (negocio_id, profesional_id, dia_semana, rango)
select '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333', d, r::public.timerange
from generate_series(1, 6) as d,
     unnest(array['[09:00,12:00)', '[14:00,19:00)']) as r;
