# Manish 3D · Importar de MakerWorld

Extensión de Chrome (Edge y Brave también sirven) que agrega un botón **Importar a
Manish 3D** en las páginas de modelo de makerworld.com. Lee el título, los perfiles
de impresión (tiempo y gramos) y las fotos, y abre
`/admin/productos/importar` en el panel con todo cargado. Ahí se elige el perfil,
se ve el costo y el precio (mismo modelo que la calculadora) y se guarda como
producto visible (se puede desmarcar antes de guardar).

## Instalar (una sola vez)

1. Abrí `chrome://extensions`.
2. Activá **Modo de desarrollador** (arriba a la derecha).
3. **Cargar descomprimida** → elegí esta carpeta (`extension/makerworld`).
4. Fijá el ícono en la barra y elegí el destino: producción o `localhost:3000`.

Después de cambiar algún archivo de la carpeta, tocá ↻ en la tarjeta de la extensión.

## Cómo funciona

- `makerworld.js` corre en makerworld.com: lee `__NEXT_DATA__` de la página y baja
  las fotos desde la misma pestaña (el CDN de MakerWorld solo acepta pedidos con
  origen makerworld.com, por eso el servidor no puede bajarlas).
- `background.js` guarda los datos una hora en el almacenamiento de la extensión y
  abre el panel con `#mw=<id>`.
- `bridge.js` corre solo en `/admin/productos/importar` de manish3d.com y
  localhost, y le pasa los datos a la página por `postMessage`.

No guarda contraseñas ni claves: el producto se crea con la sesión que ya tenés
abierta en el panel.

## Si deja de funcionar

MakerWorld puede cambiar la estructura de su página. Lo que se lee está todo en
`perfiles()` y `leerDiseno()` de `makerworld.js`: `design.instances[]` con
`prediction` (segundos), `weight` (gramos) e `instanceFilaments`.
