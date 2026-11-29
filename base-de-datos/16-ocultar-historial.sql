-- =====================================================================
-- Ya te llega · El cliente elimina su historial de pedidos
-- =====================================================================
--
-- El cliente puede quitar de "Mis pedidos" un pedido terminado, o todo su
-- historial. NO se borra nada de verdad: el pedido queda marcado como
-- oculto para el cliente (oculto_cliente). Las cuentas, la comision, la
-- calificacion y el panel del administrador siguen igual.
--
-- Solo pedidos propios y terminados (entregado o cancelado). Un pedido en
-- curso no se puede ocultar. Nadie escribe directo: solo la funcion.
--
-- Agrega una columna con valor por defecto; no cambia nada existente.
-- Se puede correr varias veces.
-- =====================================================================

alter table public.pedidos add column if not exists oculto_cliente boolean not null default false;

-- p_id = un pedido; p_id null = todo el historial terminado del cliente.
-- Devuelve cuantos pedidos quedaron ocultos.
create or replace function public.ocultar_historial(p_id uuid default null)
returns integer
language plpgsql security definer set search_path to 'public'
as $function$
declare n integer;
begin
  update public.pedidos p
     set oculto_cliente = true
    from public.clientes c
   where c.id = p.cliente_id
     and c.user_id = auth.uid()
     and p.estado in ('entregado', 'cancelado')
     and p.oculto_cliente = false
     and (p_id is null or p.id = p_id);
  get diagnostics n = row_count;
  return n;
end
$function$;

revoke all on function public.ocultar_historial(uuid) from public, anon;
grant execute on function public.ocultar_historial(uuid) to authenticated;

-- Comprobacion: cuantos pedidos hay y cuantos estan ocultos
select count(*) as pedidos, count(*) filter (where oculto_cliente) as ocultos from public.pedidos;
