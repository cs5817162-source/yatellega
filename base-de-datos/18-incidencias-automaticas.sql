-- =====================================================================
-- Ya te llega · Incidencias automaticas y cierre de pedidos sin conductor
-- =====================================================================
--
-- Crea solas las incidencias que ve el administrador:
--   'Pedido no tomado'   pasaron espera_max_min minutos sin conductor: el
--                        pedido se cierra solo (cancelado, sin_conductor)
--   'Pedido cancelado'   lo cancelo el cliente
--   'Llego tarde'        pasaron tarde_min minutos desde que el conductor
--                        acepto y no ha entregado (o entrego despues)
--   'Novedad: ...'       la reporta el conductor con reportar_novedad
--   'Mala calificacion'  1 o 2 estrellas
--
-- Los dos tiempos se cambian en la tabla "tarifas" (5 y 45 minutos).
-- La revision corre sola cada minuto (pg_cron, gratis) y ademas la piden
-- las pantallas mientras estan abiertas.
--
-- Solo agrega cosas: no borra datos ni toca precios. Se puede correr
-- varias veces.
-- =====================================================================

-- ---------- 1) Columnas nuevas ----------
alter table public.tarifas add column if not exists espera_max_min integer not null default 5
  check (espera_max_min between 1 and 120);
alter table public.tarifas add column if not exists tarde_min integer not null default 45
  check (tarde_min between 5 and 600);

alter table public.pedidos add column if not exists motivo_cierre text;      -- 'cliente' | 'sin_conductor'
alter table public.pedidos add column if not exists aceptado_en timestamptz;
grant select (motivo_cierre, aceptado_en) on public.pedidos to authenticated;

alter table public.incidencias add column if not exists motero_id uuid references public.moteros(id);
alter table public.incidencias add column if not exists clave text;          -- solo las automaticas
create unique index if not exists incidencias_una_por_clave
  on public.incidencias (pedido_id, clave) where clave is not null;

-- Un pedido nuevo nunca llega con estos datos puestos desde el celular.
-- (No toca el precio.)
create or replace function public.ytl_limpiar_cierre() returns trigger
language plpgsql
as $function$
begin
  new.motivo_cierre := null;
  new.aceptado_en := null;
  return new;
end
$function$;

drop trigger if exists t_limpia_cierre on public.pedidos;
create trigger t_limpia_cierre before insert on public.pedidos
  for each row execute function public.ytl_limpiar_cierre();

-- ---------- 2) Anotar una incidencia (uso interno) ----------
create or replace function public.ytl_incidencia(p_pedido uuid, p_clave text, p_tipo text, p_detalle text)
returns void
language plpgsql security definer set search_path to 'public'
as $function$
begin
  insert into public.incidencias (pedido_id, cliente_id, motero_id, clave, tipo, descripcion, resuelta, referencia)
  select p.id, p.cliente_id, p.motero_id, p_clave, p_tipo, p_detalle, false,
         'Pedido: ' || coalesce(nullif(p.barrio_recogida, ''), p.direccion_recogida)
           || ' → ' || coalesce(nullif(p.barrio_entrega, ''), p.direccion_entrega)
    from public.pedidos p where p.id = p_pedido
  on conflict (pedido_id, clave) where clave is not null do nothing;
exception when others then
  -- Un error aqui nunca debe frenar el pedido: queda anotado para revisarlo
  insert into public.auditoria (actor, accion, entidad, entidad_id, motivo)
  values (auth.uid(), 'error_incidencia', 'pedido', p_pedido::text, sqlerrm);
end
$function$;

revoke all on function public.ytl_incidencia(uuid, text, text, text) from public, anon, authenticated;

-- ---------- 3) Al aceptar: hora, y no se puede tomar un pedido vencido ----------
create or replace function public.ytl_antes_aceptar() returns trigger
language plpgsql security definer set search_path to 'public'
as $function$
declare espera integer;
begin
  if old.estado = 'nuevo' and new.estado = 'aceptado' then
    select espera_max_min into espera from public.tarifas where id = 1;
    if old.creado_en < now() - make_interval(mins => coalesce(espera, 5)) then
      return null;   -- vencido: tomar_pedido devuelve falso
    end if;
    new.aceptado_en := now();
  end if;
  return new;
end
$function$;

drop trigger if exists t_antes_aceptar on public.pedidos;
create trigger t_antes_aceptar before update of estado on public.pedidos
  for each row execute function public.ytl_antes_aceptar();

-- ---------- 4) Incidencia al cancelar o al entregar tarde ----------
create or replace function public.ytl_incidencia_estado() returns trigger
language plpgsql security definer set search_path to 'public'
as $function$
declare espera integer; tarde integer;
begin
  if new.estado is not distinct from old.estado then return new; end if;
  select espera_max_min, tarde_min into espera, tarde from public.tarifas where id = 1;

  if new.estado = 'cancelado' then
    if new.motivo_cierre = 'sin_conductor' then
      perform public.ytl_incidencia(new.id, 'no_tomado', 'Pedido no tomado',
        'Pasaron ' || espera || ' minutos y ningún conductor lo tomó. La solicitud se cerró sola.');
    else
      perform public.ytl_incidencia(new.id, 'cancelado', 'Pedido cancelado',
        case when new.motivo_cierre = 'cliente' then 'Lo canceló el cliente' else 'Quedó cancelado' end
        || ' a los ' || round(extract(epoch from now() - new.creado_en) / 60) || ' minutos de pedirlo.');
    end if;
  elsif new.estado = 'entregado' and new.aceptado_en is not null
        and now() - new.aceptado_en > make_interval(mins => tarde) then
    perform public.ytl_incidencia(new.id, 'tarde', 'Llegó tarde',
      'Se entregó ' || round(extract(epoch from now() - new.aceptado_en) / 60)
      || ' minutos después de que el conductor aceptó.');
  end if;
  return new;
end
$function$;

drop trigger if exists t_incidencia_estado on public.pedidos;
create trigger t_incidencia_estado after update of estado on public.pedidos
  for each row execute function public.ytl_incidencia_estado();

-- Igual que antes, pero deja anotado que fue el cliente
create or replace function public.cancelar_pedido(p_id uuid) returns boolean
language plpgsql security definer set search_path to 'public'
as $function$
declare n int;
begin
  update public.pedidos set estado = 'cancelado', motivo_cierre = 'cliente', actualizado_en = now()
   where id = p_id and estado = 'nuevo'
     and cliente_id in (select id from public.clientes where user_id = auth.uid());
  get diagnostics n = row_count;
  return n = 1;
end
$function$;

-- ---------- 5) Revision: cierra los no tomados y marca los atrasados ----------
-- La puede pedir cualquier usuario con sesion: solo hace lo que ya toca
-- segun el reloj del servidor. Devuelve cuantos pedidos cerro.
create or replace function public.revisar_pedidos() returns integer
language plpgsql security definer set search_path to 'public'
as $function$
declare espera integer; tarde integer; n integer; r record;
begin
  select espera_max_min, tarde_min into espera, tarde from public.tarifas where id = 1;

  update public.pedidos set estado = 'cancelado', motivo_cierre = 'sin_conductor', actualizado_en = now()
   where estado = 'nuevo' and motero_id is null
     and creado_en < now() - make_interval(mins => coalesce(espera, 5));
  get diagnostics n = row_count;

  for r in
    select p.id from public.pedidos p
     where p.estado in ('aceptado', 'en_camino', 'en_recogida', 'recogido', 'en_entrega')
       and p.aceptado_en < now() - make_interval(mins => coalesce(tarde, 45))
       and not exists (select 1 from public.incidencias i where i.pedido_id = p.id and i.clave = 'tarde')
  loop
    perform public.ytl_incidencia(r.id, 'tarde', 'Llegó tarde',
      'Pasaron más de ' || tarde || ' minutos desde que el conductor aceptó y todavía no ha entregado.');
  end loop;
  return n;
end
$function$;

revoke all on function public.revisar_pedidos() from public, anon;
grant execute on function public.revisar_pedidos() to authenticated;

-- ---------- 6) Mala calificacion ----------
create or replace function public.ytl_incidencia_calificacion() returns trigger
language plpgsql security definer set search_path to 'public'
as $function$
begin
  if new.estrellas_pedido <= 2 or new.estrellas_conductor <= 2 then
    perform public.ytl_incidencia(new.pedido_id, 'calificacion', 'Mala calificación',
      'Conductor: ' || new.estrellas_conductor || ' de 5. Pedido: ' || new.estrellas_pedido || ' de 5.'
      || coalesce(' Comentario: ' || new.comentario, ''));
  end if;
  return new;
end
$function$;

drop trigger if exists t_incidencia_calificacion on public.calificaciones;
create trigger t_incidencia_calificacion after insert on public.calificaciones
  for each row execute function public.ytl_incidencia_calificacion();

-- ---------- 7) Novedad que reporta el conductor ----------
-- Devuelve: 'ok', 'texto' (falta contar que paso), 'limite' (5 por pedido),
-- 'estado' (el pedido no es suyo o ya termino) o 'permiso'.
create or replace function public.reportar_novedad(p_pedido uuid, p_tipo text, p_detalle text default null)
returns text
language plpgsql security definer set search_path to 'public'
as $function$
declare m uuid; p record; det text := trim(coalesce(p_detalle, '')); tip text := trim(coalesce(p_tipo, ''));
begin
  select id into m from public.moteros where user_id = auth.uid() and estado = 'aprobado';
  if m is null then return 'permiso'; end if;
  select * into p from public.pedidos
   where id = p_pedido and motero_id = m
     and estado in ('aceptado', 'en_camino', 'en_recogida', 'recogido', 'en_entrega');
  if not found then return 'estado'; end if;
  if tip = '' or (tip = 'Otro' and length(det) < 5) then return 'texto'; end if;
  if (select count(*) from public.incidencias where pedido_id = p_pedido and tipo like 'Novedad:%') >= 5 then
    return 'limite';
  end if;
  insert into public.incidencias (pedido_id, cliente_id, motero_id, tipo, descripcion, resuelta, referencia)
  values (p.id, p.cliente_id, m,
          'Novedad: ' || left(tip, 60),
          coalesce(nullif(left(det, 1000), ''), 'El conductor no escribió más detalle.'),
          false,
          'Pedido: ' || coalesce(nullif(p.barrio_recogida, ''), p.direccion_recogida)
            || ' → ' || coalesce(nullif(p.barrio_entrega, ''), p.direccion_entrega));
  return 'ok';
end
$function$;

revoke all on function public.reportar_novedad(uuid, text, text) from public, anon;
grant execute on function public.reportar_novedad(uuid, text, text) to authenticated;

-- ---------- 8) Mesa de ayuda: el tope de 5 cuenta solo sus mensajes ----------
-- (si no, las incidencias automaticas le gastarian el cupo al cliente)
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
       where cliente_id = c.id and tipo like 'Ayuda:%' and creado_en > now() - interval '24 hours') >= 5 then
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

-- ---------- 9) Revision automatica cada minuto ----------
do $do$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('ytl-revisar-pedidos', '* * * * *', 'select public.revisar_pedidos()');
  -- que el historial de la tarea no crezca para siempre
  perform cron.schedule('ytl-limpiar-cron', '17 8 * * *',
    $q$delete from cron.job_run_details where end_time < now() - interval '3 days'$q$);
exception when others then
  raise notice 'No se pudo programar la revisión automática: %', sqlerrm;
end
$do$;

-- Comprobacion: debe dar 5, 45, 4 disparadores y revision_automatica = 1
select (select espera_max_min from public.tarifas where id = 1) as espera_min,
       (select tarde_min from public.tarifas where id = 1) as tarde_min,
       (select count(*) from pg_trigger where not tgisinternal and tgname in
          ('t_limpia_cierre', 't_antes_aceptar', 't_incidencia_estado', 't_incidencia_calificacion')) as disparadores,
       (select count(*) from pg_extension where extname = 'pg_cron') as revision_automatica;
