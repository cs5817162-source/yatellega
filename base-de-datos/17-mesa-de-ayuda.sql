-- =====================================================================
-- Ya te llega · Mesa de ayuda del cliente
-- =====================================================================
--
-- El cliente escribe su problema desde "Mi cuenta" y le llega al
-- administrador en Incidencias del panel, con su nombre y celular para
-- llamarlo o escribirle. El cliente no puede leer ni cambiar incidencias:
-- solo enviar con la funcion pedir_ayuda.
--
-- Tope: 5 mensajes por cliente en 24 horas (para que no llenen el panel).
--
-- Agrega una columna vacia a incidencias; no cambia nada existente.
-- Se puede correr varias veces.
-- =====================================================================

alter table public.incidencias add column if not exists cliente_id uuid references public.clientes(id);

-- Devuelve: 'ok', 'texto' (muy corto), 'limite' (5 en 24 h) o 'permiso' (no es cliente)
create or replace function public.pedir_ayuda(p_tipo text, p_detalle text, p_pedido uuid default null)
returns text
language plpgsql security definer set search_path to 'public'
as $function$
declare c record; ped uuid;
begin
  select id, nombre, celular into c from public.clientes where user_id = auth.uid();
  if not found then return 'permiso'; end if;
  if length(trim(coalesce(p_detalle, ''))) < 5 then return 'texto'; end if;
  if (select count(*) from public.incidencias
       where cliente_id = c.id and creado_en > now() - interval '24 hours') >= 5 then
    return 'limite';
  end if;
  -- Solo se une un pedido si es del mismo cliente
  select id into ped from public.pedidos where id = p_pedido and cliente_id = c.id;
  insert into public.incidencias (pedido_id, tipo, descripcion, resuelta, referencia, cliente_id)
  values (ped,
          'Ayuda: ' || left(coalesce(nullif(trim(p_tipo), ''), 'Otro'), 60),
          left(trim(p_detalle), 1000),
          false,
          'Cliente ' || c.nombre || ' · +57' || c.celular,
          c.id);
  return 'ok';
end
$function$;

revoke all on function public.pedir_ayuda(text, text, uuid) from public, anon;
grant execute on function public.pedir_ayuda(text, text, uuid) to authenticated;

-- Comprobacion
select count(*) as incidencias, count(*) filter (where cliente_id is not null) as de_clientes from public.incidencias;
