-- =====================================================================
-- Ya te llega · Perfiles: foto, calificacion del cliente y ayuda del conductor
-- =====================================================================
--
-- 1) Foto de perfil de clientes y conductores (en el deposito privado
--    "documentos", carpeta propia, nombre perfil-...). Solo la ve su dueño,
--    el administrador y la otra persona del pedido MIENTRAS esta en curso.
-- 2) El conductor califica al cliente (1 a 5) despues de entregar. El
--    cliente solo ve su promedio.
-- 3) El conductor puede pedir ayuda: llega a Incidencias del panel.
-- 4) El conductor no puede cambiar sus datos y documentos ya revisados.
--
-- Solo agrega cosas: no borra datos ni toca precios. Se puede correr
-- varias veces.
-- =====================================================================

-- ---------- 1) Foto de perfil ----------
alter table public.clientes add column if not exists foto_perfil text;
alter table public.moteros  add column if not exists foto_perfil text;
grant select (foto_perfil), update (foto_perfil) on public.clientes to authenticated;
grant select (foto_perfil), update (foto_perfil) on public.moteros to authenticated;

-- La ruta de la foto de la otra persona de un pedido en curso (o nada).
-- Solo vale una foto de perfil guardada en la carpeta de su propio dueño.
create or replace function public.foto_contraparte(p_id uuid) returns text
language sql stable security definer set search_path to 'public'
as $function$
  select case
           when c.user_id = auth.uid() and m.foto_perfil like m.user_id::text || '/perfil-%' then m.foto_perfil
           when m.user_id = auth.uid() and c.foto_perfil like c.user_id::text || '/perfil-%' then c.foto_perfil
         end
    from public.pedidos p
    join public.clientes c on c.id = p.cliente_id
    join public.moteros  m on m.id = p.motero_id
   where p.id = p_id
     and p.estado in ('aceptado', 'en_camino', 'en_recogida', 'recogido', 'en_entrega')
$function$;

revoke all on function public.foto_contraparte(uuid) from public, anon;
grant execute on function public.foto_contraparte(uuid) to authenticated;

-- Para el deposito: ¿esta persona puede abrir este archivo de perfil?
create or replace function public.ytl_foto_visible(p_nombre text) returns boolean
language sql stable security definer set search_path to 'public'
as $function$
  select exists (
    select 1 from public.pedidos p
      join public.clientes c on c.id = p.cliente_id
      join public.moteros  m on m.id = p.motero_id
     where p.estado in ('aceptado', 'en_camino', 'en_recogida', 'recogido', 'en_entrega')
       and ((c.user_id = auth.uid() and m.foto_perfil = p_nombre and p_nombre like m.user_id::text || '/perfil-%')
         or (m.user_id = auth.uid() and c.foto_perfil = p_nombre and p_nombre like c.user_id::text || '/perfil-%')))
$function$;

revoke all on function public.ytl_foto_visible(text) from public, anon;
grant execute on function public.ytl_foto_visible(text) to authenticated;

drop policy if exists perfil_contraparte_lee on storage.objects;
create policy perfil_contraparte_lee on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and name like '%/perfil-%' and public.ytl_foto_visible(name));

-- ---------- 2) El conductor califica al cliente ----------
create table if not exists public.calificaciones_cliente (
  pedido_id  uuid        primary key references public.pedidos(id),
  cliente_id uuid        not null references public.clientes(id),
  motero_id  uuid        not null references public.moteros(id),
  estrellas  smallint    not null check (estrellas between 1 and 5),
  creado_en  timestamptz not null default now()
);
create index if not exists calificaciones_cliente_de on public.calificaciones_cliente (cliente_id);

alter table public.calificaciones_cliente enable row level security;
revoke all on public.calificaciones_cliente from anon, authenticated;
grant select on public.calificaciones_cliente to authenticated;
drop policy if exists calif_cliente_admin on public.calificaciones_cliente;
create policy calif_cliente_admin on public.calificaciones_cliente for select to authenticated
  using (es_admin());

-- Devuelve: 'ok', 'ya', 'estrellas' o 'permiso'
create or replace function public.calificar_cliente(p_id uuid, p_estrellas integer) returns text
language plpgsql security definer set search_path to 'public'
as $function$
declare r record;
begin
  if p_estrellas is null or p_estrellas not between 1 and 5 then return 'estrellas'; end if;
  select p.id, p.cliente_id, p.motero_id into r
    from public.pedidos p join public.moteros m on m.id = p.motero_id
   where p.id = p_id and m.user_id = auth.uid() and p.estado = 'entregado';
  if not found then return 'permiso'; end if;
  insert into public.calificaciones_cliente (pedido_id, cliente_id, motero_id, estrellas)
  values (r.id, r.cliente_id, r.motero_id, p_estrellas)
  on conflict (pedido_id) do nothing;
  if not found then return 'ya'; end if;
  return 'ok';
end
$function$;

create or replace function public.mi_calificacion_cliente()
returns table (promedio numeric, total integer)
language plpgsql stable security definer set search_path to 'public'
as $function$
declare c uuid;
begin
  select id into c from public.clientes where user_id = auth.uid();
  if c is null then return; end if;
  return query select round(avg(estrellas)::numeric, 1), count(*)::integer
                 from public.calificaciones_cliente where cliente_id = c;
end
$function$;

revoke all on function public.calificar_cliente(uuid, integer) from public, anon;
revoke all on function public.mi_calificacion_cliente() from public, anon;
grant execute on function public.calificar_cliente(uuid, integer) to authenticated;
grant execute on function public.mi_calificacion_cliente() to authenticated;

-- ---------- 3) Ayuda del conductor ----------
-- Devuelve: 'ok', 'texto' (muy corto), 'limite' (5 en 24 h) o 'permiso'
create or replace function public.pedir_ayuda_conductor(p_tipo text, p_detalle text) returns text
language plpgsql security definer set search_path to 'public'
as $function$
declare m record;
begin
  select id, nombre, celular into m from public.moteros where user_id = auth.uid();
  if not found then return 'permiso'; end if;
  if length(trim(coalesce(p_detalle, ''))) < 5 then return 'texto'; end if;
  if (select count(*) from public.incidencias
       where motero_id = m.id and tipo like 'Ayuda:%' and creado_en > now() - interval '24 hours') >= 5 then
    return 'limite';
  end if;
  insert into public.incidencias (motero_id, tipo, descripcion, resuelta, referencia)
  values (m.id,
          'Ayuda: ' || left(coalesce(nullif(trim(p_tipo), ''), 'Otro'), 60),
          left(trim(p_detalle), 1000),
          false,
          'Conductor ' || m.nombre || ' · +57' || m.celular);
  return 'ok';
end
$function$;

revoke all on function public.pedir_ayuda_conductor(text, text) from public, anon;
grant execute on function public.pedir_ayuda_conductor(text, text) to authenticated;

-- ---------- 4) Datos verificados del conductor ----------
-- El conductor edita celular, Nequi, direccion y foto de perfil, pero no los
-- datos y documentos que el administrador ya reviso.
create or replace function public.ytl_protege_conductor() returns trigger
language plpgsql
as $function$
begin
  if auth.uid() = old.user_id and not public.es_admin()
     and (new.user_id, new.nombre, new.cedula, new.placa, new.licencia_vence, new.soat_vence, new.tecnomecanica_vence,
          new.foto_selfie, new.foto_licencia, new.foto_tarjeta_propiedad, new.foto_soat, new.foto_tecnomecanica,
          new.foto_moto_placa, new.foto_moto_lado, new.foto_pasado_judicial)
         is distinct from
         (old.user_id, old.nombre, old.cedula, old.placa, old.licencia_vence, old.soat_vence, old.tecnomecanica_vence,
          old.foto_selfie, old.foto_licencia, old.foto_tarjeta_propiedad, old.foto_soat, old.foto_tecnomecanica,
          old.foto_moto_placa, old.foto_moto_lado, old.foto_pasado_judicial) then
    raise exception 'Ese dato solo lo cambia Ya te llega.';
  end if;
  return new;
end
$function$;

drop trigger if exists t_protege_conductor on public.moteros;
create trigger t_protege_conductor before update on public.moteros
  for each row execute function public.ytl_protege_conductor();

-- Comprobacion: debe dar 2, 1 y 0
select (select count(*) from information_schema.columns
         where table_schema = 'public' and column_name = 'foto_perfil') as columnas_foto,
       (select count(*) from pg_policies where schemaname = 'storage' and policyname = 'perfil_contraparte_lee') as regla_foto,
       (select count(*) from public.calificaciones_cliente) as calificaciones_cliente;
