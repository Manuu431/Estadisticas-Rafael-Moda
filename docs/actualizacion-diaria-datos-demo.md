# Actualización diaria de los datos de ejemplo

La API genera datos ficticios para la demostración. Las filas nuevas de `tickets` no proceden de ventas reales. La interfaz debe identificar los datos como ficticios antes de activar esta tarea.

## Ejecución

El Cron vive en el proyecto backend (`backend-node/vercel.json`) y llama por GET a `/api/internal/daily-demo-update` una vez al día con la expresión `0 6 * * *` en UTC, es decir, a las 08:00 en Madrid en verano y a las 07:00 en invierno (en Hobby Vercel puede invocarlo en cualquier momento de esa hora, hasta 59 minutos de variación). Vercel solo activa Cron Jobs en Production.

La ejecución genera **el día completo de hoy** (`Europe/Madrid`) antes de que abra la tienda, con el horario de los datos de ejemplo: de lunes a viernes por la mañana (10:00–13:29) y por la tarde (17:00–20:29), el sábado solo por la mañana y el domingo cerrado (salvo en las ferias de stock de `generate_seed.js`). Las ventas con una hora que todavía no ha llegado no se ven: la vista `v_sales` solo incluye `sold_at <= NOW()`; las consultas que leen `tickets` y `payments` directamente (Cobros, pendientes de cobro y la ficha de cliente) llevan la misma regla (`HAS_HAPPENED` en `utils/salesRules.js`), así que el pago de una venta de las 19:00 tampoco sale por la mañana. Cada conexión de la API fija su zona horaria a Madrid (`SET time_zone` con el desfase de verano o invierno, calculado en `utils/timezone.js`, así que no hacen falta las tablas de zonas horarias de MySQL). Así, la web parece una tienda en directo: por la mañana solo salen las ventas de la mañana y las de la tarde van apareciendo solas según pasa el reloj, sin más ejecuciones. `v_sales` conserva sus cálculos de importe, coste y beneficio.

## Qué genera cada día

El generador (`backend-node/src/utils/dailyDemoData.js`, funciones puras con tests) usa **las mismas reglas que `db/generate_seed.js`**, que las exporta (`RULES`): número de tickets según el año, el mes y el día de la semana, rebajas, formas de pago, horario y nombres y poblaciones inventados. Lee de la base lo que necesita (productos con su precio, coste y las tallas y colores ya vendidos; clientes que compraron en el último año; ventas de los últimos 20 días; pagos a cuenta pendientes) y escribe:

- **Tickets** numerados por año (`source_year`, `source_code`: el siguiente al último del año), con `total` y `pending`.
- **Líneas** con `source_line`, talla, color (a veces sin color), `discount_pct` en rebajas, `amount` ya con el descuento y coste, que puede ser NULL (unas pocas líneas, y siempre en un producto que nunca lo tuvo). De vez en cuando un arreglo (`service`) o un descuento suelto del ticket (`discount`).
- **Clientes:** cerca del 60 % de los tickets son de una cliente registrada, elegida entre las que compraron en el último año (más probable cuanto más viene); de vez en cuando entra una **cliente nueva** con nombre y población inventados (unas 40 al año, como en el seed). Las que dejan de venir acaban «en riesgo» y «perdidas» solas.
- **Pagos** en `payments`: tarjeta, efectivo, Bizum, cheques de campaña, vales, mixtos y **pagos a cuenta** (forma 3) que dejan el ticket pendiente. A partir del tercer día, cada día que abre la tienda algunos de esos pendientes de los últimos 120 días reciben el **resto** (forma 4) y su `pending` vuelve a 0; unos pocos se quedan sin pagar.
- **Devoluciones:** alguna prenda vendida en los últimos 20 días vuelve por la mañana en un ticket propio, en negativo, con su reembolso (102, 106 o vale 101).
- **Ediciones** de campañas y temporadas: las que faltan de este año y del que viene (como «Generar años pendientes»), si el tipo se repite, no pasa de su último año y la edición aún no ha empezado. Si las fechas guardadas de un tipo difieren de las que define el tipo, se omite ese tipo para no duplicar una edición movida a mano. No se cambian filas existentes.

La misma fecha da siempre el mismo día (generador pseudoaleatorio con la fecha como semilla), sea cual sea la hora a la que se ejecute. Una cliente nueva cuya primera compra es por la tarde sale en la lista de clientes «sin compras» hasta que llega esa hora.

## Idempotencia y transacción

`demo_update_days.process_date` es clave primaria. La tarea inserta la fecha procesada, los clientes nuevos, los tickets, sus líneas, los pagos, los restos de los pagos a cuenta y las ediciones en una sola transacción InnoDB. Si dos invocaciones coinciden, la restricción única deja que una sola continúe; la otra revierte y responde `alreadyProcessed`. Cualquier error revierte también la marca del día junto a las ventas, por lo que se puede reintentar con seguridad.

## Configuración manual previa a activar el Cron

1. En Vercel, abre el proyecto backend `estadisticas-rafael-moda` y añade `CRON_SECRET` en **Settings → Environment Variables**, con un valor aleatorio de al menos 16 caracteres (con menos, la ruta responde 401 a todo). Asígnalo a **Production** y también a **Preview** si quieres que la ruta protegida pueda comprobarse en despliegues Preview. No lo guardes en Git ni lo compartas en logs.
2. La base tiene que tener el esquema actual (`db/schema.sql`, con `demo_update_days`, `payments` y la vista `v_sales` que esconde las ventas futuras). Para pasar la base de producción a este esquema, sigue «Paso a producción del esquema de la tienda» en [despliegue.md](despliegue.md).
3. Después de revisar el código y la migración, despliega el backend. Vercel registra el Cron del despliegue Production. No hay Cron automático en Preview; Preview solo recibe la variable si se asigna ese ámbito.
4. Comprueba el resultado en los logs de la función Cron en Vercel. Las llamadas sin `Authorization: Bearer <CRON_SECRET>` reciben 401.

El plan Hobby admite hasta 100 Cron Jobs por proyecto, con un máximo de una ejecución al día y precisión horaria de ±59 minutos. Cron no tiene cargo separado, pero ejecuta una Vercel Function: cuentan las invocaciones, duración y demás límites de funciones del plan. Pro permite frecuencia por minuto y precisión por minuto; esta tarea no necesita esa frecuencia. Los Cron Jobs solo se ejecutan sobre Production.

Fuentes: [Cron Jobs](https://vercel.com/docs/cron-jobs), [gestionar y proteger Cron Jobs](https://vercel.com/docs/cron-jobs/manage-cron-jobs), [uso y precios de Cron Jobs](https://vercel.com/docs/cron-jobs/usage-and-pricing).