-- T047 · borrar_datos_cliente: borrado a pedido del cliente (FR-033, Ley 1581, contracts/rpc.md).
-- Para todas las citas del mismo WhatsApp en el negocio del profesional: borra nombre, WhatsApp y
-- aceptación, registra datos_borrados_en y cancela las citas futuras todavía reservadas.
-- data-model.md: citas.cliente_nombre, citas.cliente_whatsapp, citas.privacidad_aceptada_en,
-- citas.datos_borrados_en, citas.estado.

create function public.borrar_datos_cliente(p_cita_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
set timezone = 'America/Bogota'
as $$
declare
  v_cita public.citas%rowtype;
  v_canceladas integer;
  v_anonimizadas integer;
begin
  -- Solo citas de un negocio del usuario con sesión; una cita ajena se trata como inexistente.
  select c.* into v_cita
  from public.citas c
  join public.negocios n on n.id = c.negocio_id
  where c.id = p_cita_id and n.dueno_id = (select auth.uid())
  for update of c;
  if not found then
    raise exception 'CITA_NO_EXISTE' using errcode = 'P0001';
  end if;

  if v_cita.datos_borrados_en is not null then
    raise exception 'DATOS_YA_BORRADOS' using errcode = 'P0001';
  end if;

  -- Primero cancelar las futuras reservadas (todavía se reconocen por el WhatsApp).
  update public.citas c
  set estado = 'cancelada'
  where c.negocio_id = v_cita.negocio_id
    and c.cliente_whatsapp = v_cita.cliente_whatsapp
    and c.estado = 'reservada'
    and lower(c.rango) > now();
  get diagnostics v_canceladas = row_count;

  update public.citas c
  set cliente_nombre = null,
      cliente_whatsapp = null,
      privacidad_aceptada_en = null,
      datos_borrados_en = now()
  where c.negocio_id = v_cita.negocio_id
    and c.cliente_whatsapp = v_cita.cliente_whatsapp;
  get diagnostics v_anonimizadas = row_count;

  return jsonb_build_object('citas_anonimizadas', v_anonimizadas, 'citas_canceladas', v_canceladas);
end;
$$;

revoke execute on function public.borrar_datos_cliente(uuid) from public;
grant execute on function public.borrar_datos_cliente(uuid) to authenticated;
