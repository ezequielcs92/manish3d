-- Analíticas propias de la tienda: eventos anónimos y el informe que las resume.
-- La base es compartida con prospectos: RLS y permisos solo sobre esta tabla.

create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  visitor_id text not null,
  session_id text not null,
  event text not null check (event in ('page_view', 'add_to_cart', 'whatsapp_click', 'instagram_click', 'order_created')),
  path text not null,
  product_slug text,
  source text not null default 'directo',
  device text not null check (device in ('celular', 'computadora'))
);

create index if not exists analytics_events_created_at_idx on public.analytics_events (created_at desc);

alter table public.analytics_events enable row level security;

-- Sin escritura desde el navegador: los eventos los inserta el servidor (/api/track).
revoke all on public.analytics_events from anon, authenticated;
grant select on public.analytics_events to authenticated;
grant select, insert, delete on public.analytics_events to service_role;

drop policy if exists "Management can read analytics" on public.analytics_events;
create policy "Management can read analytics"
on public.analytics_events for select
to authenticated
using (public.current_user_role() in ('superadmin', 'admin_operativo'));

-- security invoker: respeta RLS, así que un cliente logueado recibe todo en cero.
create or replace function public.analytics_report(p_days integer default 30)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
with
  desde as (select now() - make_interval(days => greatest(p_days, 1)) as t),
  ev as (select e.* from public.analytics_events e, desde where e.created_at >= desde.t),
  sesiones as (
    select
      session_id,
      (array_agg(source order by created_at))[1] as source,
      (array_agg(device order by created_at))[1] as device,
      bool_or(path like '/producto/%') as vio_producto,
      bool_or(event = 'add_to_cart') as agrego,
      bool_or(event = 'whatsapp_click') as consulto,
      bool_or(event = 'page_view' and path = '/checkout') as checkout,
      bool_or(event = 'order_created') as pedido
    from ev group by session_id
  ),
  pedidos as (select o.* from public.orders o, desde where o.created_at >= desde.t and o.channel = 'tienda'),
  vendidos as (
    select i.product_id, sum(i.quantity) as unidades, sum(i.quantity * i.unit_price) as importe
    from public.order_items i join pedidos p on p.id = i.order_id
    where p.payment_status = 'pagado'
    group by i.product_id
  ),
  interes as (
    select
      product_slug as slug,
      count(*) filter (where event = 'page_view') as vistas,
      count(distinct visitor_id) filter (where event = 'page_view') as visitantes,
      count(*) filter (where event = 'add_to_cart') as carritos,
      count(*) filter (where event = 'whatsapp_click') as consultas
    from ev where product_slug is not null group by product_slug
  ),
  productos as (
    select
      i.slug,
      coalesce(p.name, i.slug) as nombre,
      p.line::text as linea,
      p.price as precio,
      coalesce(cardinality(p.images), 0) as fotos,
      i.vistas, i.visitantes, i.carritos, i.consultas,
      coalesce(v.unidades, 0) as unidades,
      coalesce(v.importe, 0) as importe
    from interes i
    left join public.products p on p.slug = i.slug
    left join vendidos v on v.product_id = p.id
  )
select jsonb_build_object(
  'dias', greatest(p_days, 1),
  'primer_evento', (select min(created_at) from public.analytics_events),
  'totales', (select jsonb_build_object(
      'visitantes', count(distinct visitor_id),
      'visitas', count(distinct session_id),
      'paginas', count(*) filter (where event = 'page_view'),
      'instagram', count(*) filter (where event = 'instagram_click')) from ev),
  'embudo', (select jsonb_build_object(
      'visitas', count(*),
      'vio_producto', count(*) filter (where vio_producto),
      'interes', count(*) filter (where agrego or consulto),
      'agrego_carrito', count(*) filter (where agrego),
      'consulto_whatsapp', count(*) filter (where consulto),
      'checkout', count(*) filter (where checkout),
      'pedido', count(*) filter (where pedido),
      'carrito_abandonado', count(*) filter (where agrego and not pedido)) from sesiones),
  'pedidos', (select jsonb_build_object(
      'creados', count(*),
      'pagados', count(*) filter (where payment_status = 'pagado'),
      'facturado', coalesce(sum(total) filter (where payment_status = 'pagado'), 0)) from pedidos),
  'productos', coalesce((select jsonb_agg(to_jsonb(x) order by x.vistas desc) from (select * from productos order by vistas desc limit 200) x), '[]'::jsonb),
  'origenes', coalesce((select jsonb_agg(to_jsonb(x) order by x.visitas desc) from (
      select source as origen, count(*) as visitas, count(*) filter (where agrego or consulto) as con_interes
      from sesiones group by source order by 2 desc limit 15) x), '[]'::jsonb),
  'dispositivos', coalesce((select jsonb_agg(to_jsonb(x) order by x.visitas desc) from (
      select device as dispositivo, count(*) as visitas, count(*) filter (where agrego or consulto) as con_interes
      from sesiones group by device) x), '[]'::jsonb),
  'paginas', coalesce((select jsonb_agg(to_jsonb(x) order by x.vistas desc) from (
      select path as pagina, count(*) as vistas from ev
      where event = 'page_view' and path not like '/producto/%' and path not like '/pedido/%'
      group by path order by 2 desc limit 15) x), '[]'::jsonb)
);
$$;

revoke all on function public.analytics_report(integer) from public, anon;
grant execute on function public.analytics_report(integer) to authenticated, service_role;
