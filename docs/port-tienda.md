# Port de la versión de la tienda a la versión pública

Estado a **03/12/2026**. Objetivo: que este repo (la demo del portafolio) se vea y funcione como la versión instalada en
la tienda (repo privado `estadisticas-tienda`, rama `main`), con **datos inventados**. Rama de trabajo: `port-tienda`,
creada desde `refactor`. Ni `master` ni `refactor` se tocan hasta revisar el resultado.

Fuente del port: `main` del repo privado en `10b6bea` (incluye las ideas 8 y 9 de estadísticas de clientes, `575b478`, y
F10 «Mañana y tarde», `10b6bea`). El repo privado **solo se lee** (`git show main:<ruta>` o `git archive main`), nunca se
modifica, y de él no se copia nada de `.env`, `etl/`, `instalacion/`, mapas CSV, datos ni documentos con datos de la tienda.

## Qué entra y qué se queda fuera

**Entra** (todo lo visual y todas las pantallas que tienen sentido con datos de ejemplo):

| Parte | Qué |
|---|---|
| Inicio | Modo privacidad, cifras de Cobros («Cobrado» y «Pendiente de cobro»), devoluciones, unisex, filtro Franja (`?franja=morning\|afternoon`), campañas |
| Ventas | Color y talla por línea, unisex, nota de cobertura del margen, «sin coste», Franja en «Más filtros» y en la hoja móvil |
| Clientes | Lista con compras y estado, «Se pierden», Estadísticas (incluidas «Registradas y anónimas» y «Clientas en campañas»), Zonas y la ficha de cliente |
| Cobros | Página nueva: cobrado por día y forma de pago, vales, pendientes de cobro con sus pagos |
| Comparativa, Gastos | Cambios de la tienda (margen con cobertura, unisex) y F10 (Franja; «Mañana y tarde» en Comparativa) |
| Calendario, Campañas y temporadas | Ediciones hasta el año que viene, mensajes de validación en español |
| Backend | Esquema de la tienda, endpoints nuevos (`/statistics/clients/*`, `/cash`, `/pending`, `/clients/purchases`, `/clients/:id/profile`), `dayPart`, margen con cobertura |
| Diseño | `App.css` y `DESIGN.md` completos, fuentes en local (`@fontsource`) |

**Se queda fuera** (solo tiene sentido en el PC de la tienda):

| Qué | Por qué |
|---|---|
| `etl/` (Firebird → MySQL), mapas CSV, `seed_tienda.sql`, `migrate_f9_payments.sql` | Leen el programa de caja real; aquí los datos los genera `db/generate_seed.js` |
| Botón «Actualizar datos», `/api/refresh`, `refresh_runs`, `config/refresh.js`, `refreshLock`, `useDataRefresh`, `RefreshButton` | Lanzan el ETL en el PC de la tienda |
| `instalacion/`, `INSTALACION.md`, tarea nocturna | Instalación en Windows de la tienda |
| `app.js` con `localOnly` (solo 127.0.0.1) y `securityHeaders` (CSP del Express que sirve el frontend) | Aquí el frontend y la API van por separado en Vercel, con CORS |
| Límite de intentos del login en memoria (`loginLimiter`, `utils/login.js`) | En Vercel cada petición puede ir a otra instancia: el límite lo pone el Firewall (ver `docs/despliegue.md`) |
| Interruptor de pantallas (`config/features.js`, `/api/features`, `FeaturesProvider`, `ScreenGate`) | Servía para esconder pantallas aún no adaptadas a los datos reales; en la demo se ven todas |
| Rechazo de tokens de la demo en `middleware/auth.js` | Aquí el modo demo existe: se queda el `auth.js` público (solo lectura para la demo) |
| `docs/adaptacion/`, `VALIDACION.md`, nombres de clientes reales, cifras reales | Son de la tienda |

**Se queda de la versión pública**: modo demo (`POST /api/users/demo`, botón en el login, «Modo demo» en la barra
lateral, `utils/errors.js` con el aviso de solo lectura en los diálogos), `VITE_API_URL` y CORS, `vercel.json` de los dos
proyectos, `robots.txt`, la actualización diaria de la demo (`/api/internal/daily-demo-update`), README y `docs/`.

## Esquema y datos de ejemplo

`backend-node/db/schema.sql` es **el de la tienda** con tres cambios: sin `refresh_runs`, con `demo_update_days` y con
`WHERE t.sold_at <= NOW()` en `v_sales` (las ventas de la actualización diaria aparecen según pasa la hora). Se han
quedado las columnas `source_*` (código en el programa de caja) para poder copiar el backend tal cual; el seed las
rellena con números inventados (número de ticket por año, línea dentro del ticket, código de cliente y de modelo).

Diferencias con el esquema público anterior: `families.kind` (`product`, `service`, `discount`, `payment`), sección
`unisex`, el color pasa de `products` a `sale_lines`, `sale_lines.amount` (importe ya con descuentos), `discount_pct`,
`unit_cost` puede ser NULL, `units` puede ser negativo (devoluciones), `tickets.client_id`, `total`, `pending`, tabla
`payments`, y `clients.source_code`. **No es compatible con la base de producción actual**: hay que recargar esquema y
seed (ver «Decisiones»).

`db/generate_seed.js` exporta `buildSeed({ now })` y `toSql(data)`, con tests en `db/generate_seed.test.js`. Con el mismo
«ahora» sale siempre lo mismo. Genera desde 2020 hasta ahora (unos 9.800 tickets, 15.300 líneas, 10.500 pagos, 486
clientes):

- Clientes registrados (~60 % de los tickets) y anónimos. Cada cliente tiene una historia (llega, viene más o menos y a
  veces deja de venir): salen habituales, en riesgo, perdidas recientes y de hace más de dos años, nuevas, ocasionales y
  sin compras. Lugares de 18 poblaciones y 6 provincias, alguna escrita de varias formas («Gandia», «Gandía», «GANDIA»)
  y algunos clientes sin población o sin CP.
- Pagos con tarjeta, efectivo, Bizum, cheques de campaña (10), vales (2), mixtos y pagos a cuenta (3) con el resto (4)
  otro día; algunos se quedan pendientes (recientes y de hace más de dos años, «perdidos»).
- Devoluciones en un ticket aparte con su reembolso (102, 106 o vale generado 101).
- Arreglos (`service`), algún descuento suelto (`discount`), prendas unisex, ~4 % de líneas sin coste (y una marca sin
  coste hasta 2022, para ver la nota «Margen sobre el X % de las ventas»), alguna línea sin color y artículos sin talla.
- Horario: mañanas y tardes de lunes a viernes, el sábado solo por la mañana y cuatro **ferias de stock** (campañas que
  no se repiten) con ventas el sábado por la tarde y el domingo.
- `demo_update_days` lleva el día de hoy: la tarea diaria no vuelve a generar ese día.

No hay líneas `payment` (cobros de apartados) en los datos de ejemplo: los apartados se modelan con pagos a cuenta.

## Lo que ya está hecho (base, en `port-tienda`)

1. **Backend completo** (commit `b7b2507`): esquema, seed y sus tests, todos los controladores, rutas y utilidades de la
   tienda (salvo lo de la tabla de arriba), `errorHandler` que no escribe SQL con datos en el log, tests unitarios y de
   integración (`*.integration.test.js`, se saltan sin `DB_TEST_NAME` o sin MySQL). `npm test`: 265 de 265 con un MySQL
   de pruebas; `npm run lint` limpio.
2. **Capa compartida del frontend** (commit `ba0a08a`): `App.css` y `DESIGN.md` de la tienda (sin «Actualizar datos»,
   con un apartado del modo demo), fuentes con `@fontsource`, `config/` (`database.js` con `VITE_API_URL` y los
   endpoints nuevos, `labels.js`, `axios.js`, `info.js` con Cobros en el menú), todas las `utils/` y los hooks compartidos
   con sus tests, los componentes compartidos (abajo), rutas en `App.jsx` y pantallas provisionales para Cobros, la ficha,
   Estadísticas y Zonas. `npm test`: 683 de 686 (fallan 3 del `SalesFilters` antiguo, que sustituye el paquete 2);
   `npm run lint` y `npm run build` limpios. Inicio con datos de ejemplo se ve bien y sin errores de consola.

Componentes y archivos **de la base** (ningún paquete los cambia; si un paquete necesita cambiarlos, lo dice en su
informe y se hace aparte): `App.css`, `DESIGN.md`, `App.jsx`, `main.jsx`, `index.html`, `package.json`, `config/*`,
`utils/*`, `hooks/useDebouncedValue`, `useFetch`, `useMoreFilters`, `useRestoreFocus`, `useShowMore`,
`components/BottomSheet`, `DayPartFilter`, `DeltaPill`, `FieldDropdown`, `Layout`, `Logo`, `MobileHeader`, `MobileTabBar`,
`MoreFilters`, `Pagination`, `PanelCard`, `PrivateRoute`, `SalesFields`, `Segments`, `Sidebar`, `table/ShowMoreButton`,
`table/TablePlaceholder`, `table/TicketDetail`, `pages/More.jsx`, `pages/Login.jsx`, todo `backend-node/` salvo lo que
se asigna al paquete 6.

Dos archivos de un paquete los **importan** otros sin cambiarlos: `pages/controlPanel/cards/CardState.jsx` (paquete 1;
lo usan Clientes y la ficha) y `pages/expenses/ExpensesPick.jsx` (paquete 2; lo usa Cobros). Son iguales en los dos
repos y no hay que tocarlos.

## Paquetes de trabajo (fase B)

Cada paquete toca **solo sus archivos** (rutas desde `frontend-react/src/` salvo que se diga otra cosa), así que pueden ir
en paralelo, cada uno en su worktree sobre `port-tienda`. En todos:

- Copiar de `main` del repo privado (`git show main:frontend-react/src/<ruta>`), con finales de línea LF, y adaptar solo
  lo necesario: quitar lo de la tabla «Se queda fuera» y los comentarios que hablen de la tienda real («su madre»,
  TallasColores, el ETL, cifras reales).
- Mantener lo de la versión pública: endpoints desde `DATABASE_TABLES` (nunca `'/api/...'` a mano) y el aviso de solo
  lectura de la demo donde se guarda algo.
- Traer los tests de la tienda de esos archivos y dejar `npm test`, `npm run lint` y `npm run build` limpios.
- Probar en el navegador con el seed cargado en un MySQL local, en escritorio (1440 px) y móvil (375 px): consola sin
  errores, sin peticiones fallidas, sin scroll horizontal. Entrar con «Entrar en modo demo» (`DEMO_MODE=true`).
- Commit en inglés con la línea `Co-Authored-By` y sin push. Al terminar, decir qué se ha copiado tal cual y qué se ha
  adaptado.

### 1. Inicio — Sonnet

Archivos: `pages/controlPanel/**` (todo, con sus tests: `ControlPanel.jsx`, `ControlPanel.test.jsx`, `cards/Campaigns.jsx`
y su test, `cards/CashFigures.jsx` (nuevo), `cards/Filters.jsx`, `cards/MonthSummary.jsx` y su test, `cards/TopBrands.jsx` y su
test, `cards/WeekSales.jsx` y su test, `cards/filterOptions.js`; `cards/CardState.jsx` no cambia), `components/PrivacyToggle.jsx`,
`components/PrivateData.jsx` y su test, `hooks/usePrivacyMode.js`, `hooks/usePrivacyHidden.js`.

Adaptar: quitar `RefreshButton` y `useDataRefresh` de `ControlPanel.jsx` (la recarga tras actualizar datos no existe
aquí). La Franja va en la URL como `?franja=morning|afternoon`. Comprobar el modo privacidad (difuminado, también en los
`aria-label` de las barras) y que «Cobrado» y «Pendiente de cobro» salen con datos.

### 2. Ventas, Comparativa y Gastos — Sonnet

Archivos: `pages/Sales.jsx` y su test, `components/SalesFilters.jsx` y sus dos tests, `components/SalesPanelFields.jsx`,
`components/SalesSheet.jsx`, `components/SalesSummary.jsx` y su test, `components/FiltersComponents.jsx`,
`components/table/SalesTable.jsx` y su test, `components/table/SalesMobileList.jsx` y su test, `components/table/Table.jsx`;
`pages/comparative/**` (`Comparative.jsx`, `CompareBreakdown.jsx`, `CompareChart.jsx`, `CompareKpis.jsx` y su test,
`ComparePeriods.jsx` y su test, y los tests públicos que ya existan en esa carpeta); `pages/expenses/**` (`ExpensesPick.jsx`
no cambia).

Comprobar: Franja en «Más filtros» y en la hoja móvil, «Mañana y tarde» en Comparativa (solo lunes a viernes, con su
nota), nota de cobertura del margen filtrando la marca Sinigual antes de 2022, «sin coste» en la tabla, pastilla Unisex,
devoluciones en negativo.

### 3. Clientes: lista, «Se pierden» y ficha — Sonnet

Archivos: `pages/Clients.jsx` y su test, `components/ClientsAnonymous.jsx` y su test, `components/ClientsFilters.jsx` y
sus dos tests, `components/ClientsLost.jsx`, `components/table/ClientLink.jsx`, `components/table/ClientsTable.jsx` y su
test, `components/table/ClientsMobileList.jsx` y su test, `hooks/useOpenClient.js`, `pages/clientProfile/**`
(`ClientProfile.jsx` sustituye al provisional, su test, `ProfileBlocks.jsx`, `ProfileTickets.jsx`).

Comprobar: pestañas `/clientes` (lista), `/clientes/se-pierden`, `/clientes/estadisticas` y `/clientes/zonas` (las lee `Clients.jsx`), filtros por provincia y
ciudad, estados (habitual, en riesgo, perdida, nueva, ocasional, sin compras), la ficha con sus tickets, prendas, pagos y
pendientes, y la vuelta atrás desde la ficha.

### 4. Clientes: Estadísticas y Zonas — Sonnet (Opus si las cifras no cuadran con el seed)

Archivos: `pages/clientStats/**` (`ClientStats.jsx` sustituye al provisional, su test, `GroupBlocks.jsx` (ideas 8 y 9),
`StatsBlocks.jsx`, `StatsYearsChart.jsx`) y `pages/clientZones/**` (`ClientZones.jsx` sustituye al provisional, su test,
`ZonesBlocks.jsx`).

Comprobar con los datos de ejemplo: cohortes por año, frecuencia, concentración, «Registradas y anónimas» (`/clients/groups`),
«Clientas en campañas» (`/clients/campaigns`, con las ferias de stock), zonas (Oliva como población de la tienda, resto de
Valencia, fuera, sin zona) y tramos de CP.

### 5. Cobros, Calendario y Campañas y temporadas — Sonnet

Archivos: `pages/cash/**` (`Cash.jsx` sustituye al provisional, su test, `CashBlock.jsx`, `PendingBlock.jsx`);
`pages/calendar/**`; `pages/Planning.jsx`, `pages/planning/**`, `components/ConfirmDialog.jsx`, `DialogField.jsx`,
`DialogShell.jsx`, `EditionDialog.jsx`, `ModalComponent.jsx`, `TypeDialog.jsx` y su test, `validationMessages.test.jsx`.

Adaptar: `DialogShell.jsx` y `Planning.jsx` siguen usando `writeError` de `utils/errors.js` (en la demo, guardar responde 403
y se enseña el aviso de solo lectura); esa es justo la diferencia que tienen ahora con la tienda. Comprobar en Cobros el
cobrado por día y forma, los vales, «Ver también los anteriores» y el desplegable de pagos de un pendiente.

### 6. Backend: actualización diaria, seguridad y documentación — Opus

Archivos: `backend-node/src/utils/dailyDemoData.js` y su test, `backend-node/src/controllers/dailyDemoUpdateController.js`
y su test, `backend-node/db/migrations/` (nueva migración si hace falta), y para el punto 2 `backend-node/src/controllers/statisticsController.js`
y `backend-node/src/utils/clientProfile.js` (ningún otro paquete toca el backend); `README.md`, `docs/despliegue.md`,
`docs/actualizacion-diaria-datos-demo.md`.

1. **Adaptar la tarea diaria al esquema nuevo** (ahora escribe las columnas viejas y fallaría): tickets con
   `source_year`, `source_code` (siguiente número del año), `client_id` (registrados y anónimos), `total` y `pending`;
   líneas con `source_line`, `color`, `discount_pct`, `amount` y coste que puede ser NULL; pagos en `payments`; mañanas y
   tardes de lunes a viernes y el sábado solo por la mañana, como el seed. TDD.
2. **Ventas del día que aún no han llegado**: `v_sales` las esconde, pero `/cash`, `/pending` y la ficha leen `tickets` y
   `payments` directamente, así que los pagos de una venta de las 19:00 se verían por la mañana. Añadir `t.sold_at <= NOW()`
   en esas consultas (o una vista) y un test de integración.
3. `/security-review` de toda la rama `port-tienda` (SQL y endpoints nuevos) antes de dar el port por bueno. Valorar traer
   de la tienda el hash ficticio del login (mismo tiempo de respuesta con un correo que no existe).
4. Documentación: README («Qué hace» con Cobros, Clientes, Mañana y tarde y modo privacidad), `docs/despliegue.md` con el
   paso de producción (recargar esquema y seed, ver «Decisiones») y la actualización diaria.

### Al final (después de los seis)

Pasar en `port-tienda` todos los tests de los dos proyectos, lint y build; recorrer todas las pantallas en escritorio y
375 px con el seed; repetir las capturas del README; borrar este archivo o dejarlo como registro.

## Decisiones de Manuel (tomadas el 03/12/2026)

Regla general: la versión pública sigue lo que hace el proyecto real de la tienda.

1. **Producción (Aiven):** se reconstruye la base de la demo con el esquema y el seed nuevos al desplegar. Lo hace Manuel
   a mano siguiendo «Paso a producción del esquema de la tienda» en `docs/despliegue.md` (parar el Cron, cargar
   `schema.sql` y `seed.sql`, cambiar el admin del seed por uno propio, desplegar, comprobar y volver a activar el Cron).
   Ningún agente toca Aiven ni Vercel.
2. **Columnas `source_*`:** se quedan como en la tienda, para que el backend se siga portando tal cual.
3. **«Clientas»:** se queda en femenino, como en la tienda.
4. **Interruptor de pantallas** (`config/features.js`) y **límite de intentos del login en memoria:** fuera. En la demo se
   ven todas las pantallas y el límite del login lo pone el Firewall de Vercel (`docs/despliegue.md`).

## Paquete 6 (hecho, rama `port-p6`)

- Login como en la tienda (commit `652ddcc` del repo privado): sesión de 12 horas (`TOKEN_TTL_SECONDS`, también el token
  de la demo), hash ficticio para que un correo que no existe tarde lo mismo que una contraseña mala, y topes de longitud
  de correo y contraseña. `npm audit fix` en el backend. Del mismo commit no se trae lo de la instalación en Windows, el ETL
  ni el `.env.example` de la tienda (el frontend de la sesión de 12 horas ya estaba en la base). De `b8e23b3`, el
  `openTestConnection` ya estaba; se usa también en `clientGroups.integration.test.js`.
- Ventas que aún no han llegado: `/cash`, `/pending` y la ficha leen `tickets` y `payments` con la regla de `v_sales`
  (`HAS_HAPPENED` en `utils/salesRules.js`), con tests de integración.
- Actualización diaria adaptada al esquema nuevo con las reglas del seed (`RULES` de `generate_seed.js`): tickets
  numerados, clientes registrados y nuevos, pagos, pagos a cuenta y sus restos, devoluciones, horario de mañana y tarde y
  ediciones de este año y del que viene. Fuera las migraciones viejas de `db/migrations/` (con la recarga sobran).
- Revisión de seguridad: la ruta del Cron se cierra con un `CRON_SECRET` de menos de 16 caracteres. Pendiente fuera del
  paquete: `npm audit` del frontend (4 altas y 1 crítica, se arreglan con `npm audit fix`) y una CSP en
  `frontend-react/vercel.json`.

Nota para la tienda: `cash.integration.test.js` daba un error de clave duplicada con el esquema completo (dos líneas
con `source_line = 1` en el mismo ticket); ya está corregido en `main` (`8f2c3ae`) y aquí se copió esa versión.
