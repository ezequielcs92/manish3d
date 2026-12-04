-- Origen del archivo de impresión de cada producto (por ejemplo, el modelo de
-- MakerWorld del que se importó), para bajarlo cuando entra un pedido.
--
-- Va en una tabla aparte y no como columna de products porque products es de
-- lectura pública (la tienda la consulta sin sesión): de dónde sale cada
-- archivo es un dato interno del taller.

create table if not exists public.product_sources (
  product_id uuid primary key references public.products(id) on delete cascade,
  source_url text not null check (source_url ~ '^https?://'),
  -- Perfil de impresión elegido al importar: con cuál se calculó el precio.
  profile_id bigint,
  profile_title text,
  print_seconds integer check (print_seconds is null or print_seconds >= 0),
  print_grams numeric(10, 2) check (print_grams is null or print_grams >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger product_sources_set_updated_at
before update on public.product_sources
for each row execute function public.set_updated_at();

alter table public.product_sources enable row level security;

-- La base es compartida con otra app: los permisos se dan tabla por tabla.
revoke all on public.product_sources from anon;
grant select, insert, update, delete on public.product_sources to authenticated;

create policy "El equipo gestiona el origen de los productos"
on public.product_sources
for all
to authenticated
using (public.is_staff())
with check (public.is_staff());
