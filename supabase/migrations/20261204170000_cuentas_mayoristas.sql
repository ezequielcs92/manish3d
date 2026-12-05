-- Cuentas y pedidos del catálogo mayorista (mayoristas.manish3d.com).
--
-- Una tienda se registra con sus datos y queda pendiente hasta que gestión la
-- aprueba. Aprobada, arma su pedido y lo envía por WhatsApp; el pedido queda
-- guardado con número propio (pedido 1, 2, 3… de esa tienda), con lo que se
-- pidió y a qué precio, para verlo en su perfil o repetirlo.
--
-- El pedido lo arma la función create_wholesale_order con los precios vigentes
-- de products: la tienda solo manda productos y cantidades, nunca precios.
--
-- La base es compartida con otra app: los permisos se dan tabla por tabla.

begin;

-- Mínimo por producto: la cantidad que llega a este monto (por ejemplo, con
-- $20.000 y un mayorista de $4.600 son 5 u.), salvo que el producto tenga uno
-- puesto a mano. La misma regla está en lib/mayoristas/catalog.ts.
alter table public.wholesale_settings
  add column if not exists min_line_total numeric(12, 2) not null default 20000 check (min_line_total >= 0);

alter table public.products
  add column if not exists wholesale_min_qty integer check (wholesale_min_qty is null or wholesale_min_qty >= 1);

create table if not exists public.wholesale_customers (
  user_id uuid primary key references public.users(id) on delete cascade,
  store_name text not null check (length(trim(store_name)) > 0),
  contact_name text not null check (length(trim(contact_name)) > 0),
  phone text not null check (length(trim(phone)) > 0),
  city text not null check (length(trim(city)) > 0),
  province text,
  postal_code text,
  address text,
  tax_id text,
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobado', 'rechazado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger wholesale_customers_set_updated_at
before update on public.wholesale_customers
for each row execute function public.set_updated_at();

-- La tienda edita sus datos, pero solo gestión cambia el estado.
create or replace function public.wholesale_customers_guard_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.current_user_role() in ('superadmin', 'admin_operativo') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pendiente';
  else
    new.status := old.status;
  end if;
  return new;
end;
$$;

create trigger wholesale_customers_guard_status
before insert or update on public.wholesale_customers
for each row execute function public.wholesale_customers_guard_status();

create table if not exists public.wholesale_orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.wholesale_customers(user_id) on delete cascade,
  number integer not null check (number > 0),
  -- Datos de la tienda al momento del pedido: si después los cambia, el pedido no.
  store_name text not null,
  contact_name text not null,
  phone text,
  city text,
  province text,
  postal_code text,
  address text,
  tax_id text,
  notes text,
  total numeric(12, 2) not null default 0 check (total >= 0),
  retail_total numeric(12, 2) not null default 0 check (retail_total >= 0),
  units integer not null default 0 check (units >= 0),
  created_at timestamptz not null default now(),
  unique (customer_id, number)
);

create index if not exists wholesale_orders_created_idx on public.wholesale_orders (created_at desc);

create table if not exists public.wholesale_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.wholesale_orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  quantity integer not null check (quantity > 0),
  wholesale_price numeric(12, 2) not null check (wholesale_price >= 0),
  -- Precio sugerido de venta al público (el precio final de la tienda).
  retail_price numeric(12, 2) check (retail_price is null or retail_price >= 0),
  position integer not null default 0
);

create index if not exists wholesale_order_items_order_idx on public.wholesale_order_items (order_id, position);

alter table public.wholesale_customers enable row level security;
alter table public.wholesale_orders enable row level security;
alter table public.wholesale_order_items enable row level security;

revoke all on public.wholesale_customers from anon;
revoke all on public.wholesale_orders from anon;
revoke all on public.wholesale_order_items from anon;
grant select, insert, update on public.wholesale_customers to authenticated;
-- Los pedidos se crean solo con create_wholesale_order; gestión puede borrarlos.
grant select, delete on public.wholesale_orders to authenticated;
grant select on public.wholesale_order_items to authenticated;

create policy "Cada tienda ve su cuenta mayorista y gestión ve todas"
on public.wholesale_customers
for select
to authenticated
using (user_id = (select auth.uid()) or public.current_user_role() in ('superadmin', 'admin_operativo'));

create policy "Cada tienda crea su cuenta mayorista"
on public.wholesale_customers
for insert
to authenticated
with check (user_id = (select auth.uid()));

create policy "Cada tienda edita su cuenta mayorista y gestión todas"
on public.wholesale_customers
for update
to authenticated
using (user_id = (select auth.uid()) or public.current_user_role() in ('superadmin', 'admin_operativo'))
with check (user_id = (select auth.uid()) or public.current_user_role() in ('superadmin', 'admin_operativo'));

create policy "Cada tienda ve sus pedidos mayoristas y gestión todos"
on public.wholesale_orders
for select
to authenticated
using (customer_id = (select auth.uid()) or public.current_user_role() in ('superadmin', 'admin_operativo'));

create policy "Gestión borra pedidos mayoristas"
on public.wholesale_orders
for delete
to authenticated
using (public.current_user_role() in ('superadmin', 'admin_operativo'));

create policy "Cada tienda ve lo que pidió y gestión todo"
on public.wholesale_order_items
for select
to authenticated
using (
  exists (
    select 1 from public.wholesale_orders o
    where o.id = order_id
      and (o.customer_id = (select auth.uid()) or public.current_user_role() in ('superadmin', 'admin_operativo'))
  )
);

-- Arma el pedido de la tienda logueada con los precios vigentes y valida los
-- mínimos. p_items: [{"product_id": "...", "quantity": 5}, ...].
create or replace function public.create_wholesale_order(p_items jsonb, p_notes text)
returns table (order_id uuid, order_number integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_customer public.wholesale_customers%rowtype;
  v_min_line numeric := 0;
  v_min_order numeric := 0;
  v_order uuid;
  v_number integer;
  v_total numeric := 0;
  v_retail numeric := 0;
  v_units integer := 0;
  v_position integer := 0;
  v_min integer;
  r record;
begin
  select * into v_customer from public.wholesale_customers where user_id = v_user;
  if not found or v_customer.status <> 'aprobado' then
    raise exception 'cuenta_no_aprobada';
  end if;

  select coalesce(min_line_total, 0), coalesce(min_order_total, 0)
  into v_min_line, v_min_order
  from public.wholesale_settings where id = 1;

  -- Dos envíos a la vez de la misma tienda no pueden tomar el mismo número.
  perform pg_advisory_xact_lock(hashtext('wholesale_order:' || v_user::text));
  select coalesce(max(number), 0) + 1 into v_number from public.wholesale_orders where customer_id = v_user;

  insert into public.wholesale_orders (
    customer_id, number, store_name, contact_name, phone, city, province, postal_code, address, tax_id, notes
  )
  values (
    v_user, v_number, v_customer.store_name, v_customer.contact_name, v_customer.phone, v_customer.city,
    v_customer.province, v_customer.postal_code, v_customer.address, v_customer.tax_id,
    nullif(trim(coalesce(p_notes, '')), '')
  )
  returning id into v_order;

  for r in
    select p.id, p.name, p.price, p.wholesale_price, p.wholesale_min_qty, sum((i ->> 'quantity')::integer) as qty
    from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) as i
    join public.products p on p.id = (i ->> 'product_id')::uuid
    where p.active and p.wholesale_price is not null and (i ->> 'quantity')::integer > 0
    group by p.id, p.name, p.price, p.wholesale_price, p.wholesale_min_qty
    order by p.name
  loop
    v_min := coalesce(r.wholesale_min_qty, greatest(1, ceil(v_min_line / r.wholesale_price)::integer));
    if r.qty < v_min then
      raise exception 'minimo_producto:%:%', v_min, r.name;
    end if;

    insert into public.wholesale_order_items (order_id, product_id, name, quantity, wholesale_price, retail_price, position)
    values (v_order, r.id, r.name, r.qty, r.wholesale_price, r.price, v_position);

    v_position := v_position + 1;
    v_total := v_total + r.wholesale_price * r.qty;
    v_retail := v_retail + coalesce(r.price, 0) * r.qty;
    v_units := v_units + r.qty;
  end loop;

  if v_position = 0 then
    raise exception 'pedido_vacio';
  end if;
  if v_total < v_min_order then
    raise exception 'pedido_minimo';
  end if;

  update public.wholesale_orders set total = v_total, retail_total = v_retail, units = v_units where id = v_order;

  return query select v_order, v_number;
end;
$$;

revoke all on function public.create_wholesale_order(jsonb, text) from public;
revoke all on function public.create_wholesale_order(jsonb, text) from anon;
grant execute on function public.create_wholesale_order(jsonb, text) to authenticated;

commit;
