-- El costo de cada producto pasa a una tabla privada.
--
-- products es de lectura pública (la tienda la consulta sin sesión) y el grant
-- es de tabla entera: con la clave pública se podía leer el costo. Limitarlo
-- por columna no alcanzaba, porque un cliente registrado usa el mismo rol
-- (authenticated) que el panel. Mismo criterio que product_sources.
--
-- Correr después de 20261204150000_precio_mayorista.sql, que usa el costo para
-- el relleno inicial del precio mayorista.

begin;

create table if not exists public.product_costs (
  product_id uuid primary key references public.products(id) on delete cascade,
  cost numeric(12, 2) not null default 0 check (cost >= 0),
  updated_at timestamptz not null default now()
);

create trigger product_costs_set_updated_at
before update on public.product_costs
for each row execute function public.set_updated_at();

insert into public.product_costs (product_id, cost)
select id, cost from public.products
on conflict (product_id) do update set cost = excluded.cost;

alter table public.product_costs enable row level security;

-- La base es compartida con otra app: los permisos se dan tabla por tabla.
revoke all on public.product_costs from anon;
grant select, insert, update, delete on public.product_costs to authenticated;

create policy "Gestión administra los costos de los productos"
on public.product_costs
for all
to authenticated
using (public.current_user_role() in ('superadmin', 'admin_operativo'))
with check (public.current_user_role() in ('superadmin', 'admin_operativo'));

alter table public.products drop column cost;

commit;
