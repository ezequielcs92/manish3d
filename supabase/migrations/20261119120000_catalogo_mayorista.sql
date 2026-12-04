-- Catálogo mayorista para tiendas de juegos de mesa, rol y TCG.
--
-- Vive en juegos.manish3d.com y se comparte solo por link: no está enlazado
-- desde la tienda ni se indexa. Los precios son públicos para quien tenga el
-- link, por eso se leen sin sesión. Es un catálogo aparte del minorista:
-- otros productos, precios por cantidad y pedidos por WhatsApp.

create table if not exists public.wholesale_products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  description text,
  category text not null default 'otros'
    check (category in ('dados', 'cartas', 'rol', 'mesa', 'otros')),
  images text[] not null default '{}',
  -- Escalas de precio: [{"min": 1, "price": 5000}, {"min": 10, "price": 4200}].
  -- Se aplica la escala de mayor "min" que no supere la cantidad pedida.
  price_tiers jsonb not null default '[]'::jsonb check (jsonb_typeof(price_tiers) = 'array'),
  active boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists wholesale_products_active_sort_idx
  on public.wholesale_products (active, sort_order, name);

create trigger wholesale_products_set_updated_at
before update on public.wholesale_products
for each row execute function public.set_updated_at();

-- Una sola fila con las condiciones generales del catálogo.
create table if not exists public.wholesale_settings (
  id smallint primary key default 1 check (id = 1),
  min_order_total numeric(12, 2) not null default 0 check (min_order_total >= 0),
  conditions text,
  updated_at timestamptz not null default now()
);

create trigger wholesale_settings_set_updated_at
before update on public.wholesale_settings
for each row execute function public.set_updated_at();

insert into public.wholesale_settings (id) values (1) on conflict (id) do nothing;

alter table public.wholesale_products enable row level security;
alter table public.wholesale_settings enable row level security;

-- La base es compartida con otra app: los permisos se dan tabla por tabla.
revoke all on public.wholesale_products from anon;
revoke all on public.wholesale_settings from anon;
grant select on public.wholesale_products to anon;
grant select on public.wholesale_settings to anon;
grant select, insert, update, delete on public.wholesale_products to authenticated;
grant select, update on public.wholesale_settings to authenticated;

create policy "Cualquiera ve los productos mayoristas publicados"
on public.wholesale_products
for select
to anon, authenticated
using (active = true);

create policy "Gestión administra los productos mayoristas"
on public.wholesale_products
for all
to authenticated
using (public.current_user_role() in ('superadmin', 'admin_operativo'))
with check (public.current_user_role() in ('superadmin', 'admin_operativo'));

create policy "Cualquiera lee las condiciones mayoristas"
on public.wholesale_settings
for select
to anon, authenticated
using (true);

create policy "Gestión edita las condiciones mayoristas"
on public.wholesale_settings
for update
to authenticated
using (public.current_user_role() in ('superadmin', 'admin_operativo'))
with check (public.current_user_role() in ('superadmin', 'admin_operativo'));

-- Punto de partida: los productos de la línea Lúdica, ocultos y sin precio
-- hasta que se carguen las escalas desde el panel.
insert into public.wholesale_products (name, description, category, images, sort_order)
select
  p.name,
  p.description,
  case
    when p.name ilike '%dado%' then 'dados'
    when p.name ilike '%carta%' or p.name ilike '%tcg%' then 'cartas'
    when p.name ilike '%catan%' or p.name ilike '%ficha%' then 'mesa'
    else 'otros'
  end,
  p.images,
  row_number() over (order by p.name)::int
from public.products p
where p.line = 'juegos'
  and not exists (select 1 from public.wholesale_products w where w.name = p.name);
