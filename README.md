# Pulsman · Demo "Vitrina de noche / Vitrina de día"

Propuesta visual navegable para presentar a Pulsman. **Es una demo local: no procesa pagos ni toca la tienda real.**

## Cómo abrirla

**En línea** (GitHub Pages; las páginas llevan `noindex` para no competir con pulsman.co en buscadores):

- **Esta versión, con la joyería en 3D:** https://andresgdp.github.io/pulsman-demo-3d/
- **Versión anterior, con la cadena animada:** https://andresgdp.github.io/pulsman-demo/

**En local:**

```bash
python servir.py
# abre http://127.0.0.1:5173
```

Necesita internet: las fotos se cargan desde el CDN de Shopify de pulsman.co y las fuentes desde Google Fonts. No se instaló ninguna dependencia.
No se abre con doble clic (`file://`): los módulos ES necesitan un servidor. `servir.py` corrige el tipo MIME de `.js`, que Python en Windows sirve mal.

## Qué mostrar en la presentación

1. **Hero:** una joyería en 3D con una vitrina circular de siete secciones. Al inicio se ve la campaña; al elegir una sección (menú inferior, flechas, arrastre o clic en la vitrina) la cámara viaja hasta ella sin cortes. Al pasar por una joya, esta se eleva, se ilumina y muestra nombre y precio; el clic abre su ficha.
2. **Interruptor "Noche · Él / Día · Ella"** (arriba a la derecha, solo en escritorio): lleva a Pulsman Girls o de vuelta al inicio. La página se aclara solo cuando la cámara llega.
3. **Cadenas por grosor:** filtro por milímetros. A la izquierda, una vitrina fija muestra la cadena activa (foto, nombre, precio) y una varilla de oro con su **grosor a tamaño real aproximado**; en el celular cada fila lleva miniatura.
4. **Amanecer:** al bajar desde Pulseras, el scroll lleva de la noche (él) al día (ella).
5. **Ficha** (`producto.html?p=cadena-dubai-ice-65cm`):
   - El selector de pago (en línea −10%, Addi, contra entrega) actualiza el botón.
   - Están los complementos reales (dijes, envío prioritario).
   - "Agregar" hace volar la foto al carrito.
   - Debajo, los bloques que la tienda real tiene en cada ficha, rediseñados: **artistas** (14, con rol y enlace a Instagram), **precio justo** (escala de bisutería, Pulsman y joyería fina, con la pieza marcada si cae en el rango), **Sí cumplimos** (cifras y mensajes reales de clientes transcritos, sin capturas de WhatsApp ni datos personales) y **preguntas frecuentes**.
6. **Carrito:** cantidades, total con el 10% anticipado, y un checkout que explica a dónde llevará en Shopify.
7. **Pulsman Girls** (`coleccion.html?c=pulsman-girls`): toda la página en la vitrina de día.

## Qué es real y qué no

| Real (de pulsman.co) | Demo |
|---|---|
| 27 productos, precios, precios antes, disponibilidad, variantes, fotos y descripciones | El carrito vive en `localStorage` |
| Colecciones y su contenido | "Finalizar compra" abre un aviso, no un checkout |
| Reglas comerciales: 10% pagando anticipado, envío gratis, Addi en 6 cuotas, contra entrega con anticipo de $20.000 fuera de Cali | La suscripción al boletín no envía nada |
| Complementos activos de Releasit (dijes $44.500, Pulsera Gigi, envío prioritario) | La búsqueda es local |
| Artistas, número de WhatsApp y textos de campaña | |
| Bloques de ficha: artistas, precio justo, "Sí cumplimos", FAQ; las citas se transcribieron de las capturas que publica la tienda | |

**Cambios de texto propuestos** (requieren aprobación del cliente):
- Tuteo en lugar de voseo ("Elige", no "Elegí").
- Garantía unificada en **1 año**, como dicen las fichas. La colección Girls del sitio actual dice 5 años.

**Pendiente del cliente:**
- Orden real de "Más vendidos", que no es público (por eso no aparece ese atajo).
- Fotos sobre fondo negro o PNG transparente de los 13 productos que aún no pueden entrar en la vitrina 3D, y de las cadenas finas de Pulsman Girls.
- Rango de "Precio justo": el sitio dice $150–350 mil, pero hay piezas de $399.000 (Dubai Ice, Barril Deluxe). Confirmar el rango.

## Estructura

```
index.html · coleccion.html · producto.html
assets/css/pulsman.css   tokens (noche/día), tipografía por roles, componentes, secciones
assets/js/vitrina.js     hero: menú de secciones, ficha, elección de nivel y alternativa con imágenes
assets/js/escena.js      escena 3D: cámara, luz focal, reflejo y desenfoque
assets/js/vendor/three.js three.js r186 empaquetado
assets/css/vitrina.css   estilos del hero
assets/vitrina/          escena, fotos de producto e imágenes de respaldo (se generan en fase2/)
assets/js/proof.js       artistas, precio justo, "Sí cumplimos" y FAQ de la ficha
assets/js/chain.js · rig-dubai.js · assets/img/dubai-ice.webp · tools/   hero anterior (cadena animada), ya sin uso en la página
assets/js/ui.js          header, menú, carrito, búsqueda, tarjetas, revelados, transición de luz
assets/js/store.js       carrito, formato de pesos, reglas comerciales
assets/js/data.js        catálogo real extraído de pulsman.co
assets/js/home.js · collection.js · product.js
```

**Paso a Shopify (Etapa 4):**
- Cada bloque de `index.html` corresponde a una sección Liquid (`prima_*`).
- `data.js` se reemplaza por los objetos `product` y `collection`.
- `store.js` se reemplaza por `/cart/*.js`.
- El checkout es el nativo, con los mismos medios de pago.

## Datos

`assets/js/data.js` se generó con los endpoints públicos `https://pulsman.co/products.json` y `/collections/<handle>/products.json`. Si cambia el catálogo antes de la presentación, hay que volver a extraerlo.

## Accesibilidad y rendimiento

- Con `prefers-reduced-motion`: sin intro, cambio de sección por fundido en lugar de viaje de cámara, y el amanecer resuelto en su estado final.
- Foco visible, áreas táctiles de 44 px y `aria-live` en precio, carrito y filtros.
- Al hacer foco en la galería, se navega con las flechas.
- El 3D se descarga después de la página y se pausa fuera de pantalla o con la pestaña oculta. Si el equipo no llega, baja de calidad; sin WebGL 2 o con ahorro de datos quedan las imágenes fijas.
- Para forzar un nivel: `?modo=alto`, `medio`, `bajo` o `imagen`. `?vitrina=cadenas` abre directamente una sección.
- Las imágenes llevan `srcset` del CDN de Shopify y carga diferida.
