-- Precio mayorista en cada producto de la tienda.
--
-- El catálogo mayorista (mayoristas.manish3d.com) muestra todos los productos
-- visibles de la tienda con este precio. Se guarda al grabar el producto: sale
-- del precio final y del costo (lib/calculadora/wholesale.ts), salvo que se
-- haya puesto a mano. products ya es de lectura pública, y este precio también
-- lo es para quien tenga el link del catálogo.

alter table public.products
  add column if not exists wholesale_price numeric(12, 2) check (wholesale_price is null or wholesale_price > 0),
  add column if not exists wholesale_price_manual boolean not null default false;

-- Relleno inicial con la misma regla que lib/calculadora/wholesale.ts: precio
-- final menos 35%, a la centena hacia abajo, sin bajar de costo x 3 (a la
-- centena hacia arriba) ni pasar del precio final. Los "a consultar" quedan sin
-- precio mayorista hasta que se cargue a mano.
-- Solo si products todavía tiene el costo: 20261204160000_costo_privado.sql lo
-- mueve a product_costs, y volver a correr este archivo después no debe fallar.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products' and column_name = 'cost'
  ) then
    update public.products
    set wholesale_price = least(
      price,
      greatest(floor(price * 0.65 / 100) * 100, ceil(coalesce(cost, 0) * 3 / 100) * 100)
    )
    where price is not null and price > 0 and wholesale_price is null;
  end if;
end
$$;
