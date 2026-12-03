# DESIGN.md — Rafael Moda · Estadísticas

Sistema de diseño de la app. Los tokens viven en `frontend-react/src/App.css` (`:root`, prefijo `--rm-`).
**Regla de oro:** nunca escribir un color, tamaño de letra, radio o sombra a mano; usar siempre un token `--rm-*`.
Si falta un token, se añade a `:root` primero y luego se usa.

## Carácter

Panel de gestión de una tienda de moda: cálido, editorial y tranquilo. Fondo crema, tarjetas blancas,
un único acento naranja. Titulares con serif elegante (Instrument Serif), datos e interfaz en sans (Figtree).
Densidad media: es una herramienta de trabajo, pero con aire. Nada de colores saturados ni degradados.

## Color

| Rol | Token | Valor |
|---|---|---|
| Fondo de la app | `--rm-cream` | #EFE6DA |
| Fondo login / zonas claras | `--rm-cream-light` | #FBF8F4 |
| Superficie (tarjetas, tablas) | `--rm-surface` | #FFFFFF |
| Superficie interior (caja dentro de una tarjeta) | `--rm-surface-soft` | #FBF7F2 |
| Tinte suave | `--rm-tint` | #F5EFE7 |
| Texto principal | `--rm-ink` | #221C17 |
| Texto secundario | `--rm-ink-2` | #675E56 |
| Texto terciario / notas | `--rm-ink-3` | #756D66 |
| Navegación | `--rm-nav` | #4A423B |
| Acento | `--rm-orange` | #DD6C10 |
| Acento en botones (contraste AA) | `--rm-orange-strong` / `-hover` | #B85A0D / #9C4C0B |
| Texto sobre tinte naranja | `--rm-orange-ink` | #8F4509 |
| Fondo seleccionado | `--rm-orange-tint` / `-soft` | #FBEBDD / #FDF3EA |
| Borde del botón abierto (Ventas) | `--rm-orange-line` | #F1CFB0 |
| Fila de la tabla de Ventas al pasar el cursor | `--rm-row-hover` | #FDFAF6 |
| Icono desactivado (paginación) | `--rm-icon-disabled` | #B9AEA3 |
| Pastilla Mujer, texto / Hombre, fondo | `--rm-pill-mujer-ink` / `--rm-pill-hombre` | #9A4A0A / #EDE8E3 |
| Pastilla Unisex, fondo / texto (contraste 6,4:1) | `--rm-pill-unisex` / `--rm-pill-unisex-ink` | #EEEAD3 / #5A5326 |
| Positivo (ingresos, subidas) | `--rm-positive` + `-tint` | #1E6B45 / #E7F3EC |
| Negativo (gastos, bajadas) | `--rm-negative` + `-tint` | #A3261B / #FBE9E7 |
| Coste de la mercancía (serie) | `--rm-cost` | #5E534A |
| Sección Hombre (reparto mujer/hombre/unisex) | `--rm-section-hombre` | #4A413A |
| Sección Unisex (reparto y leyenda; caqui apagado, 3,2:1 sobre blanco y sobre Hombre) | `--rm-section-unisex` | #9A9157 |
| Barra sin datos (gráfica de barras) | `--rm-bar-empty` | #EFE7DE |
| Ranking, puestos 2 en adelante | `--rm-rank-soft` | #EDC9A8 |
| Periodo comparado (relleno) | `--rm-compare` | #CFC3B5 |
| Periodo comparado (línea fina) | `--rm-compare-line` | #B7ACA1 |
| Bordes | `--rm-line` · `-strong` · `-soft` · `-dashed` | |
| Fondo del control segmentado | `--rm-segs-bg` | #E4D9CA |
| Calendario: campaña, texto / hover | `--rm-event` · `--rm-event-ink` / `-hover` | #FBE3CF · #7A3A06 / #F8D2B1 |
| Calendario: campaña fuera del mes, barra / texto | `--rm-cal-event-out` / `--rm-cal-event-ink-out` | #FDF0E5 / #8F6338 |
| Calendario móvil: barra / barra fuera del mes | `--rm-cal-bar` / `--rm-cal-bar-out` | #F2B786 / #F8DBC2 |
| Campañas y temporadas: línea bajo las pestañas | `--rm-tabs-line` | #E0D5C7 |
| Campañas y temporadas: fila abierta / borde de la caja de ediciones | `--rm-row-open` / `--rm-line-box` | #FFFDFA / #F0E8DE |
| Campañas y temporadas, móvil: borde de la tarjeta abierta | `--rm-orange-line-soft` | #F1D9C4 |
| Calendario: línea, fin de semana, día de fuera | `--rm-cal-line` · `--rm-cal-weekend` · `--rm-cal-out` | #F0E8DE · #FDFBF8 · #7A6F65 |
| Barra de pestañas móvil | `--rm-tabbar-bg` | rgba(255, 255, 255, .94) |

- El naranja es el **único** acento: acción principal, elemento activo, foco. No usarlo para decorar.
- Botón relleno = `--rm-orange-strong` (el `--rm-orange` puro no da contraste suficiente con texto blanco).
- Positivo/negativo siempre con el token, nunca verde/rojo puros (`#008000`, `#ff0000`).
- Foco: `--rm-focus-ring` (`0 0 0 3px` de `--rm-orange-focus`) como anillo.

### Gráficas (Recharts)

Rejilla `#F2ECE5` (= `--rm-line-soft`), solo horizontal. Separador entre barras/porciones: `#FFFFFF`.

Serie categórica, en este orden: `#DD6C10, #1176A6, #5E8C2A, #4A3AA7, #1E9E86, #A3261B, #B3308A`;
el resto agrupado como "Otras" en `#8C8178`. Ahora mismo **ninguna pantalla la usa**: vivía en
`SERIES_COLORS` dentro de `pages/controlPanel/ControlPanelComponents.jsx` y se fue con la tarta de familias
de Inicio. Si vuelve a hacer falta una serie categórica, se recrea en un sitio compartido (`config/`) y no
se copia la paleta en cada pantalla.

**Comparación de dos series** (no categórica): la serie principal en `--rm-orange` y la de contraste
en `--rm-cost` (ingresos frente a coste, en Gastos) o `--rm-compare` (periodo A frente a B, en
Comparativa). Gastos se dibuja con `pages/expenses/ExpensesChart.jsx` y Comparativa con
`pages/comparative/CompareChart.jsx`; los dos pasan los tokens como `var(--rm-*)` a Recharts, no escribir
hex en las gráficas de comparación. Los textos de los ejes de Comparativa se estilan por CSS
(`.compare-chart .recharts-cartesian-axis-tick-value`), porque `var()` no vale en un atributo SVG.

**Barras apiladas de recuentos** (Clientes, «Estadísticas»): la serie principal (nuevas) abajo en `--rm-orange` y la otra encima en
`--rm-compare`, con las esquinas redondeadas solo arriba. Eje Y con pasos de 1, 2 o 5 (`countScale`), no la escala en euros de Gastos.

**Año contra año acumulado** (Inicio): área y línea del año en curso en `--rm-orange` (relleno al 8 %) y línea
del año anterior en `--rm-compare-line`, de 1,75 px y discontinua (`4 4`). `--rm-compare` es demasiado claro
para un trazo fino: se reserva para las barras rellenas. El último punto se marca con un círculo blanco de borde
naranja. Eje X con una marca por mes y eje Y con cinco niveles; la leyenda del encabezado usa `.panel-legend-line`
(sólida para el año en curso, `is-dashed` para el anterior). El recorrido va del 1 de enero **al día de hoy**,
no al último mes cerrado, para que coincida con el «Año» de la tarjeta de marcas; en enero se queda en el
31 de diciembre en vez de saltar al año nuevo (`yearChartRange`).

## Tipografía

- Interfaz y datos: `--rm-font` (Figtree 400/500/600/700).
- Titulares de página y cifras destacadas: `--rm-font-display` (Instrument Serif, peso 400, `line-height` ~1).
- Las dos fuentes van **en local**, con los paquetes `@fontsource/figtree` y `@fontsource/instrument-serif` (versión exacta,
  importados en `main.jsx`, solo los pesos de arriba), nunca desde Google Fonts (el navegador no avisa a Google en cada visita).
  Un peso nuevo se importa ahí (`@fontsource/figtree/800.css`), no con un `<link>`.
- Escala de texto: `--rm-text-3xs` 10 · `--rm-text-2xs` 11 · `2xs-plus` 11,5 · `--rm-text-xs` 12 · `xs-plus` 12,5 · `sm` 13 · `sm-plus` 13,5 · `md` 14 · `md-plus` 14,5 · `lg` 15 · `base` 16 · `icon` 17 · `icon-plus` 18 · `lg-plus` 19 · `xl` 20 · `2xl` 22 px.
- Escala display: `--rm-display-2xs` 24 · `xs` 28 · `xs-plus` 34 · `sm` 36 · `md` 40 · `lg` 42 · `xl` 46 · `2xl` 52 · `3xl` 58 px.
- Etiquetas / kickers: `--rm-text-xs`, 600, MAYÚSCULAS, `letter-spacing: 0.08em` (0.12em en login).
- Cifras en tablas: alinear a la derecha y usar `font-variant-numeric: tabular-nums`.
- Formato español, siempre desde `utils/format.js`: importes con separador de miles y dos decimales
  (`4.902,21 €`) y porcentajes con un decimal (`+9,9 %`, `76,0 %`). El `es-ES` de `toLocaleString` no agrupa
  los números de cuatro cifras, por eso los formateadores pasan `useGrouping: 'always'`.

## Forma, sombra y espacio

- Radios: `--rm-radius-xs` 6 · `--rm-radius-sm` 10 · `--rm-radius-btn` 11 · `--rm-radius` 12 · `--rm-radius-lg` 18 px (tarjetas = `lg`) · `--rm-radius-field` 14 px (campos grandes del móvil) · `--rm-radius-dialog` 20 px (diálogos).
- Sombras: `--rm-shadow` (tarjetas en reposo), `--rm-shadow-raised` (elementos flotantes). Tonos marrones, nunca negro.
- Espaciado en múltiplos de 0.125rem (2 px); los habituales: 0.375, 0.5, 0.875, 1, 1.25, 1.5, 1.75 rem.
- Contenido principal: `padding: 2.25rem 2.75rem 2.75rem 1.25rem` (escritorio), `1.5rem 1rem 2rem` (<992px).

## Componentes

- **Tarjeta** (`.panel-card`): superficie blanca, borde `--rm-line`, radio `lg`, `--rm-shadow`, padding `1.625rem 1.75rem`.
  Título `.panel-card-title` (`text-lg`, 600). Separadores internos `.panel-divider`.
  Las tarjetas que comparten fila miden lo mismo de alto: la rejilla las estira (sin `align-items-start`),
  `.panel-card` lleva `h-100` y el contenido crece con `flex-grow-1`. El bloque de cierre (totales, barra de
  progreso, resumen) se baja con `mt-auto`, así que el espacio sobrante queda **encima** de él, no repartido.
  Por debajo de 992 px cada tarjeta ocupa su línea y mide lo que necesita.
- **Encabezado de página**: `.panel-kicker` (`text-sm`, `ink-2`) encima de `.panel-title` (serif `display-lg`).
- **Periodo de Ventas** (`.panel-period`): en lugar del kicker, el texto del periodo en `text-sm-plus` (13,5 px), 500, `ink-2`,
  a 6 px del titular (`.panel-heading`). El selector es un `FieldDropdown` (ver **Desplegable de campo**; la lista es la de la app, no la nativa del navegador) de 12,25 rem con la palabra «Periodo»
  dentro (`.panel-field-label`, `text-sm`, `ink-2`), el valor en peso normal y `bi-chevron-down`; nombre accesible «Periodo: Este mes». Con «Personalizado…»
  salen «Desde» y «Hasta» con el mismo campo, en una fila propia bajo la barra; si «Desde» es posterior a «Hasta» no se aplica y
  `.panel-note.text-negative` lo avisa. Los campos de fecha no se
  vuelven a escribir desde la app mientras se teclean (si no, el navegador borraría lo que está a medias): una fecha que no existe
  (31/06) se avisa en vivo («La fecha «Hasta» no es válida.») y no se aplica. En la hoja móvil, «Ver resultados» con el periodo
  incompleto o inválido no cierra la hoja ni descarta nada: dice qué falta («Elige las dos fechas del periodo.»).
- **Barra de filtros de Ventas**: una línea con 10 px de separación: buscador (`.panel-field-search`, 300 px, lupa de `text-icon`),
  Periodo (196 px) y Marca (200 px), los dos `FieldDropdown` (`.panel-field.is-labelled`) con la etiqueta dentro y flecha de `text-base`;
  después Todo / Mujer / Hombre / Unisex con `.panel-segs.is-plus` (`text-sm-plus`), un hueco y «Más filtros» (`.panel-btn.is-soft`: icono de
  deslizadores de `text-icon`, flecha de `text-base` que gira; abierto, `--rm-orange-tint`, borde `--rm-orange-line`, texto
  `--rm-orange-ink`). El buscador se aplica a los 300 ms; Periodo, Marca y sección, al momento; el panel, con «Aplicar».
- **Panel «Más filtros» de Ventas** (`.filters-panel.sales-panel`): tarjeta blanca de radio 16 px y padding 20 × 22 px, a 12 px de la barra,
  con 18 px entre la rejilla y los botones y la animación de bajada de 0,25 s. La rejilla (`.sales-panel-grid`) tiene 5 columnas iguales
  con 14 px de separación desde 1200 px y 3 por debajo (sin diseño de tablet, se reflúe): Familia, Talla y Color (`FieldDropdown` sin palabra interior,
  `.panel-field.is-plain`, con «Todas» / «Todos» como primera opción; la etiqueta de arriba apunta al botón con `htmlFor`; la lista flota sobre la tabla si no cabe en la tarjeta) y Precio de venta (€) y Beneficio (€), cada uno con «Desde» y «Hasta»
  separados 6 px. La etiqueta (`.sales-panel-label`, `text-xs-plus`, 600, `--rm-nav`) va a 7 px del campo. Abajo a la derecha, a 8 px,
  «Limpiar filtros» y «Aplicar» con `.is-compact` (40 px, radio `--rm-radius-btn`, `text-md`). «Aplicar» manda los cinco filtros;
  «Limpiar filtros» vacía solo esos cinco y deja los de la barra. En móvil los mismos campos van en la hoja «Filtros», uno por línea.
- **Resumen de Ventas** (`.panel-summary`): a la derecha del titular, `text-md`, `ink-2`, `line-height` 1,5, alineado a la derecha, con
  las cifras en `<strong>` (`ink`, 600). Dos líneas: «X € vendidos · Y € de beneficio» y «N líneas de venta · N prendas» (singular
  con 1). Suma todas las líneas que cumplen los filtros, no solo la página visible. La cabecera alinea por abajo (`align-items-end`).
  Si `/api/sales` manda `summary.margin`, una tercera línea `.panel-summary-margin` (mismo `text-md` `ink-2`, sin estilo propio: va sobre
  `--rm-cream`, donde `ink-3` no llega a AA) con la nota de cobertura de coste de **Beneficio y margen** («Margen 39,2 %», «Margen sobre el
  52,0 % de las ventas» o «Sin datos de coste suficientes», y entonces el beneficio es «—»). Sin ventas, cargando o con error, no hay nota.
- **KPI**: etiqueta `.panel-label` + valor `.panel-stat` (`text-xl`, 600) o `.panel-display` (serif) para el principal;
  `.panel-display-hero` (`display-2xl`) para la cifra que manda en la tarjeta.
- **Comparativa bajo una cifra**: `DeltaPill` (pastilla positiva/negativa con flecha) seguida de la frase
  `vs. <periodo> · <importe>` en `.panel-note` (`text-sm`, `ink-2`). Sin dato con el que comparar, la pastilla
  se sustituye por «sin comparación». Si la variación redondeada a un decimal es 0, la pastilla es neutra
  (`.delta-pill.is-flat`: `--rm-tint` con `--rm-nav`), sin flecha y sin signo: «0,0 %».
- **Barras por periodo**: columna `.panel-bar-col` con `.panel-bar-slot` (4,75 rem de alto) y `.panel-bar` dentro;
  los tramos sin ventas usan `.panel-bar.is-empty`. Junto a cada barra naranja va la del mismo tramo del año
  anterior en `.panel-bar.is-compare` (`--rm-compare`), las dos a la misma escala (el pico de las dos series).
  La etiqueta va debajo en `.panel-bar-label`. La columna es un `<button>` para que el importe de
  `.panel-tooltip.panel-bar-tip` salga con el cursor, con el dedo y con el teclado; su `aria-label` lleva los dos
  años, así que no hace falta `role="img"` en el grupo.
- **Reparto mujer/hombre/unisex**: `.panel-split` (8 px, fondo `--rm-section-hombre`) con `.panel-split-fill` naranja al
  porcentaje de Mujer y, si hay ventas unisex, `.panel-split-fill.is-unisex` (`--rm-section-unisex`) a continuación; lo que
  queda es Hombre. Leyenda con `.panel-swatch.is-mujer` / `.is-hombre` / `.is-unisex` (la de Unisex solo si hay ventas).
- **Barra de progreso**: `.panel-track.is-thin` (6 px, fondo `--rm-line-soft`) con `.panel-fill` naranja, y encima
  la frase a la izquierda y el porcentaje a la derecha en `.panel-note`.
- **Ranking** (`.panel-rank`): rejilla de puesto · nombre · barra · importe · prendas. El primero lleva
  `.panel-fill` naranja y el resto `.panel-fill.is-soft` (`--rm-rank-soft`), todos proporcionales al primero.
  Por debajo de 992 px la fila se parte en dos líneas (puesto, nombre e importe arriba; barra y prendas debajo,
  sangradas). Encima va el destacado: `.panel-label.is-accent` («N.º 1», naranja) + nombre en
  `.panel-display-brand` (serif `display-md`, `display-sm` en móvil) y, a la derecha, el importe y
  «N prendas · X % de las ventas».
- **Beneficio y margen** (`.panel-profit`): alineados a la derecha en escritorio y a la izquierda por debajo de
  992 px, donde el bloque cae bajo la cifra principal. El margen solo se enseña como porcentaje («Margen 39,2 %») si el
  servidor dice que hay coste suficiente (`margin.hasEnoughCost`, regla del 70 %). Si no: el beneficio con la nota «Margen
  sobre el X % de las ventas», o, sin ningún coste, «—» con «Sin datos de coste suficientes». Nunca un 0 inventado
  (`utils/margin.js`). Lo mismo en Gastos: la nota de la tarjeta Beneficio; si el margen no es fiable, el % y el beneficio
  de cada fila de la tabla pasan a «—» y el pie lo explica; en Comparativa, el beneficio sin coste sale «—» y sin variación; en Ventas,
  la nota va en el resumen de la cabecera y en `SalesSummaryCard` (ver **Resumen de Ventas** y **Ventas en móvil**).
- **Devoluciones** (tarjeta semanal de Inicio): bajo Prendas / Tickets / Ticket medio, una línea `.panel-muted`
  «N devueltas · X €», solo si hay devoluciones. No cambia el alto de la tarjeta de la fila (la rejilla las iguala).
- **Botones**: `.btn-brand` (relleno) para la acción principal (máx. uno por vista), `.btn-brand-outline` para la secundaria.
  Alto 50 px en formularios, 600, `text-lg`. Los botones se basan en Bootstrap vía variables `--bs-btn-*`, no se reescriben a mano.
- **Controles segmentados** (`Segments`, `.panel-segs`; un solo componente con `options`, `value`, `onChange`, `label` y `className`): para cambiar periodo/vista dentro de una tarjeta, o la sección
  (Todo / Mujer / Hombre / Unisex) desde el encabezado de Inicio. Fondo `--rm-segs-bg`, pastilla activa blanca con
  `--rm-shadow-raised`. En móvil el del encabezado ocupa todo el ancho (`.panel-head-segs`).
- **Filtro «Franja»** (F10, `DayPartFilter`, `.panel-daypart`; textos y valores en `utils/dayParts.js`): un `Segments` más, **Todo / Mañana / Tarde**,
  con nombre accesible «Franja del día». «Todo» es el valor por defecto y no manda nada a la API, así que sin tocarlo nada cambia. Mañana = antes de
  las **15:30**, tarde = desde las 15:30 en punto: el corte vive **solo en el servidor** (`backend-node/src/utils/dayPartRules.js`, `AFTERNOON_FROM`) y
  la interfaz no escribe la hora en ningún sitio, para no tener dos copias. Cuenta todas las ventas de esa franja, también las de un sábado por la tarde
  o un domingo (ferias de stock: son ventas de verdad). Dónde va:
  **Inicio**, en el encabezado, antes del de sección (en la URL, `?franja=morning|afternoon`; un valor desconocido es «Todo»); filtra la semana, el mes y
  «Marca más vendida». Campañas y Cobros no se filtran por franja y lo dicen en una nota (`.panel-muted` / `.panel-note`): los gastos de una campaña son del
  día entero y los pagos se apuntan por día, sin hora. En móvil ocupa su propia fila a ancho completo (`.panel-head-segs`, botones de 44 px).
  **Ventas**, como sexto campo del panel «Más filtros» (etiqueta «Franja» en `.sales-panel-label`; las tres opciones se reparten el ancho de la
  columna, `.sales-daypart`) y último de la hoja «Filtros» en móvil (`.sheet-label`); se aplica con «Aplicar» / «Ver resultados» como el resto del
  panel y «Limpiar filtros» / «Limpiar» la quitan. No va en la barra: con buscador, Periodo, Marca y sección ya no cabe en una línea a 1440 px.
  **Gastos**, en `.expenses-tools`, detrás de Días / Semanas / Meses / Años (`is-plus`); en móvil, a ancho completo con las tres opciones a partes iguales.
  **Comparativa**, a la derecha del titular (`.compare-head`, como la cabecera de Gastos; en móvil, debajo y a ancho completo): la misma franja en A y en B.
  En el modo «Mañana y tarde» no se enseña (ya la fija el modo).
- **Logo** (`.app-logo`): la versión horizontal (`assets/logo/logo-horizontal.svg`), 46 px de alto en la barra
  lateral y 34 px en la cabecera móvil.
- **Navegación**: barra lateral (≥992 px, 15.5rem de ancho) con grupos en mayúsculas; en móvil, `MobileHeader` + `MobileTabBar` + `BottomSheet`.
- **Tablas**: superficie blanca, cabecera en `text-xs` mayúsculas `ink-2`, filas separadas con `--rm-line-soft`.
- **Tabla de Ventas** (`SalesTable`, `.sales-row`): rejilla `96px minmax(0,2.2fr) minmax(0,1.5fr) 96px 64px 48px 108px 108px`
  con 16 px entre columnas, padding 0 24 px, filas de 58 px separadas con `--rm-line-soft` y texto de `text-md`; cabecera de 46 px
  en `--rm-cream-light`, `text-xs-plus`, 600, `ink-2`, sin mayúsculas y sin botones de orden (la venta más reciente va primero).
  Fecha («28 sep», o «28 sep. 2025» si no es del año en curso) y Prenda llevan una segunda línea (hora, color) en `.sales-sub`
  (`text-xs-plus`, `ink-3`) a 2 px. Uds., Importe y Beneficio, a la derecha con cifras tabulares; Importe en 600 y Beneficio en
  `--rm-positive` y 500, sin signo; una pérdida va en `--rm-negative` con «−» (`.sales-profit.is-negative`); una línea sin coste (beneficio `null`) dice «sin coste» en
  `--rm-ink-3`, peso 400 (`.sales-profit.is-none`), nunca «+0,00 €». La sección es una pastilla de 24 px (`.sales-pill`): Mujer `--rm-orange-tint` con
  `--rm-pill-mujer-ink`, Hombre `--rm-pill-hombre` con `--rm-section-hombre`, Unisex `--rm-pill-unisex` con `--rm-pill-unisex-ink`. Al pasar el cursor, `--rm-row-hover`.
  Por debajo de 1200 px las filas no bajan de 59,5 rem y la tabla se desplaza dentro de su tarjeta (`.sales-scroll`).
- **Ventas en móvil** (<992 px, `.sales-page`): cabecera con el periodo en `text-sm` y «Ventas» en `display-sm`, a 4 px; el párrafo de
  resumen desaparece y lo sustituye `SalesSummaryCard` (`.sales-card`: tarjeta de radio `lg` con `--rm-shadow`, padding 16 px,
  dos columnas a 12 px). Cada columna lleva «Vendido» / «Beneficio» en `text-xs` `ink-3` y el importe en `lg-plus` 600
  (el beneficio, en `--rm-positive`; «—» en `ink` si no hay ningún coste) y, bajo el beneficio, la nota de cobertura de coste
  (`.sales-card-margin`, `text-xs`, `ink-3`, sobre blanco; la misma regla que el escritorio); debajo, en toda la fila, «N líneas de
  venta · N prendas» en `text-xs-plus` `ink-2`.
  Los bloques van a 14 px y el contenido con padding 10 × 16 × 24 px: Ventas compensa con margen negativo el padding general de
  `.app-main` (24 × 16 × 32 px) en vez de cambiarlo para todas las pantallas. Buscador a ancho completo (`.panel-field.is-large`:
  48 px, radio 14, `text-lg`, lupa de `icon-plus`), después Todo / Mujer / Hombre / Unisex (botones de 44 px y `text-md`) y «Filtros»
  (`.m-btn`, 48 px) a 10 px. El buscador se aplica a los 300 ms (como en escritorio, para no lanzar una petición por tecla) y la sección al momento; la hoja, al pulsar «Ver resultados».
- **Hoja «Filtros» de Ventas** (`.m-sheet.is-sales`, `SalesSheet`): título en `display-xs` y «Cerrar» sin relleno. Periodo a ancho
  completo (con «Desde» y «Hasta» si es «Personalizado…»), rejilla de 2 columnas a 10 px con Marca, Familia, Talla y Color, y Precio
  de venta (€) y Beneficio (€) con sus dos campos iguales. Etiqueta encima (`.sheet-label`, `text-sm`, 600, `--rm-nav`, a 6 px),
  campos de 48 px y radio 14, bloques a 14 px; los desplegables son `FieldDropdown large` (con flecha: al ser un botón con lista propia, la flecha avisa de que se abre; el artboard la omitía) y su lista cabe dentro de la hoja. «Limpiar» (`--rm-tint`) vacía
  toda la hoja (Periodo vuelve a «Este mes»), lo aplica y cierra; «Ver resultados» aplica y cierra.
- **Lista de ventas en móvil** (`SalesMobileList`, `.sales-day`, `.sales-item`): ventas agrupadas por día, la más reciente primero. Título del
  día en `text-md` 600 («Hoy, jueves 1», «Sábado 26», «Sábado 26 de julio» o «Sábado 26 de julio de 2025» según sea del mes, del año o
  de otro año) y, a la derecha, el total del día **completo** en `text-sm` `ink-2` (no cambia al ver más). Cada venta (`.sales-item`):
  mínimo 4,25 rem (68 px), padding 0 16 px y 12 px entre columnas; hora en 40 px (`xs-plus`, 600, `ink-3`), nombre en `md-plus` 600
  cortado con «…», debajo «Marca · Sección · T. X · N uds.» (las unidades solo si son más de una) en `xs-plus` `ink-3`, y a la derecha el
  importe en `md-plus` 600 y el beneficio con signo en `text-xs`, 600, `--rm-positive` (una pérdida, «−» y `--rm-negative`). Sin paginación de flechas: 12 ventas y debajo un
  `.m-btn` a ancho completo (`ShowMoreButton`) «Ver más ventas (N)» con las que faltan, que añade 12 por pulsación y desaparece al llegar al final; al cambiar un
  filtro vuelve a las 12 primeras.
- **Color y talla en Ventas** (datos por línea, `color` y `size`): en la tabla, la segunda línea de Prenda (`.sales-sub`) es el color o «Sin color», y la celda Talla, la talla o «—» (`lineColor`, `lineSize`); en móvil, el color va en la línea de meta entre la sección y la talla («Lois · Mujer · Marino · T. M») y se omite si falta, igual que la talla.
- **Estados de Ventas** (`TablePlaceholder`, `.sales-state`; lo usan también Clientes, Gastos y Campañas y temporadas, con `TableState`): la cabecera de la tabla se queda y el cuerpo, de unas tres filas de alto
  (10,875 rem), centra el mensaje en `text-md` y `ink-2`. Cargando: `.spinner-border-sm` en `--rm-orange` (sin giro con
  `prefers-reduced-motion`) y «Cargando ventas…», y el resumen de la cabecera se sustituye por dos siluetas `.panel-skeleton`:
  un cero es un dato, así que no se enseña mientras carga. Sin resultados: «No hay ventas con estos filtros.» (o «Todavía no hay
  ventas hoy.» con Hoy y ningún otro filtro), resumen a cero y sin pie de paginación. Si falla la carga: el `CardError` de siempre
  («No se han podido cargar estos datos.» y «Reintentar») y el resumen en guiones. En móvil, el mismo mensaje en una tarjeta blanca.
- **Clientes en escritorio** (`.clients-page`, 24 px entre bloques): encabezado con `.panel-heading` y `.panel-period` («486 clientes
  registrados», singular con 1; es el total real de la tabla y no cambia al filtrar; mientras carga, una silueta `.clients-count-skeleton`)
  encima del titular. Una sola tarjeta `.data-card` lleva la barra de filtros, la tabla y el pie de paginación, a diferencia de Ventas, donde
  la barra va fuera. Barra (`.clients-filters`): padding 18 × 24 px, una línea con 10 px de separación; buscador que ocupa el espacio libre
  («Buscar por nombre o código postal»), Provincia de 200 px y Ciudad de 190 px (`.panel-field.is-labelled`, «Todas» primero). Sin «Más
  filtros» ni Todo / Mujer / Hombre / Unisex. Al final de la barra, «Limpiar filtros» (`.panel-btn`, 42 px, con `bi-x-lg`), que no está en el
  artboard: solo sale cuando hay buscador, provincia o ciudad puestos y los vacía los tres. El buscador se aplica a los 300 ms; Provincia y Ciudad, al momento. Ciudad solo ofrece las ciudades de la
  provincia elegida; al elegir otra provincia la ciudad se vacía (al volver a «Todas» se conserva) y «Limpiar filtros» quita también
  el texto del buscador de la consulta sin esperar los 300 ms. La barra se queda montada al cruzar los 992 px, así que no se pierden
  los filtros al pasar de escritorio a móvil.
  Tabla (`ClientsTable`, `.clients-row`): Nombre · **Estado** (pastilla `.client-status`, ver «Clientes, estado y «Se pierden»»; «—» sin compras) · Ciudad · Provincia · CP · Tickets · Total · Última compra · Ticket medio en la rejilla
  `minmax(0,1.6fr) 96px minmax(0,1.2fr) minmax(0,1fr) 64px 96px 108px 112px 108px` (datos de `/api/clients/purchases`, textos de `purchaseCells`;
  Tickets, Total y Ticket medio a la derecha con cifras tabulares, la fecha como dd/mm/aaaa; null = «—»; un cliente sin compras enseña «Sin compras» en la
  columna Tickets y guiones, todo en `ink-3` con `.is-none`; un total negativo lleva «−»). Con 8 columnas ya no cabe sin desplazamiento por debajo de ~1.100 px:
  la tabla va en `.clients-scroll` (`overflow-x: auto`, filas de 67 rem como mínimo, igual que `.sales-scroll`) con 16 px entre columnas y padding 0 24 px. Cabecera de 44 px en `--rm-cream-light`, `text-xs-plus`, 600, `ink-2`, sin mayúsculas y sin
  botones de orden (el orden alfabético lo da el SQL); filas de 52 px con borde superior `--rm-line-soft` y `text-md`. Nombre en 500, Ciudad
  normal, Provincia en `ink-2` y CP a la derecha en `ink-2` con cifras tabulares; el texto largo se corta con «…». Al pasar el cursor,
  `--rm-row-hover`. 
  **Bloque «Clientes registrados y anónimos»** (`ClientsAnonymous`, un `PanelCard` entre la cabecera y la tarjeta de la lista; también en móvil): título «Clientes registrados y anónimos»,
  nota «Este mes · <mes>, hasta el día N» (periodo fijo «Mes», con `periodRange('mes')`: Clientes no tiene selector de periodo y no se inventa uno) y tres KPI en `.clients-anon`
  (rejilla `auto-fit` de mínimo 10 rem: tres columnas en escritorio, apilados en móvil): Registrados y Anónimos (`.panel-label`, importe en `.panel-stat`, tickets en `.panel-muted`) y «% anónimo»
  (fracción del importe y, debajo, «x % de los tickets»). Un % `null` es «Sin datos suficientes», nunca 0 %. Cargando: tres `.panel-skeleton.is-stat`; error: `CardError` solo en el bloque (la lista sigue).
  Estados (`TablePlaceholder`, `clientsState`; reutilizan `.sales-state*` de Ventas): la barra y la cabecera de la tabla se quedan y el
  cuerpo (10,875 rem) centra el mensaje. Cargando: spinner naranja y «Cargando clientes…», y el recuento de la cabecera de página es una
  silueta `.clients-count-skeleton`. Sin resultados: «No hay clientes con estos filtros.», sin pie, y la cabecera sigue con el total real.
  Error: el `CardError` de siempre («No se han podido cargar estos datos.» y «Reintentar»); un error gana a los datos antiguos. Si falla
  solo el recuento, la cabecera no lo enseña.
- **Clientes en móvil** (<992 px): la cabecera usa las reglas móviles de `.panel-heading` (recuento en `text-sm`, «Clientes» en
  `display-sm`, a 4 px). No hay enlace «‹ Más» (la app no tiene cabecera con flecha) ni hoja «Filtros»: la barra sale de la tarjeta y se
  apila en `.clients-mobile`, con bloques a 14 px. Buscador `.panel-field.is-large` (48 px, radio 14, padding 0 14 px, lupa de
  `icon-plus`, texto de `text-lg`, «Nombre o código postal»); debajo Provincia y Ciudad en `.clients-selects` (2 columnas a 10 px,
  `.is-large` con la palabra a `text-sm`, sin flecha). «Limpiar filtros» (no está en el artboard) sale solo con algún filtro puesto como
  `.m-btn` a ancho completo. Buscador a los 300 ms; desplegables, al momento. Como en Ventas, `.clients-page` compensa con margen negativo
  (−18 px arriba, −8 px abajo) el padding de `.app-main` para dejar el contenido en 6 × 16 × 24 px.
  Lista (`ClientsMobileList`, `.clients-list` a 14 px): tarjeta `.m-list` y una fila `.clients-item` por cliente, de 62 px como mínimo, con
  padding 0 16 px, 12 px entre columnas y borde `--rm-line-soft` salvo la primera. Avatar `.clients-avatar` de 38 px, `--rm-tint`, texto
  `--rm-nav` en `text-sm` 700, con las iniciales de las dos primeras palabras del nombre (una sola letra si hay una palabra). Nombre en
  `text-lg` 600 con «…» y debajo, en `text-sm` `ink-2`, «Ciudad (Provincia) · CP» y una tercera línea `.clients-item-buys` (`xs-plus`, `ink-2`, cifras tabulares, puede partirse en dos) «12 tickets · 1.234,50 € · Última 03/10/2026 · Medio 102,88 €» (`purchaseSummary`; «Sin compras» en `ink-3`); la fila sigue siendo de 62 px como mínimo (padding vertical 8 px) y crece con el texto; no es táctil. La provincia en la segunda línea: la provincia solo sale si no es Valencia y no se llama
  igual que la ciudad («Pego (Alicante) · 03780», «Oliva · 46780», «Madrid · 28014»). Sin paginación de flechas: 12 clientes y un `.m-btn`
  a ancho completo «Ver más clientes (N)» (`ShowMoreButton` y el hook `useShowMore`) con los que faltan, que añade 12 por pulsación y desaparece al llegar al final; al cambiar un
  filtro vuelve a los 12 primeros. Cargando, sin resultados y error: los mensajes del escritorio, sin cabecera de tabla, en una tarjeta blanca.
- **Clientes, estado y «Se pierden»** (F7, tanda 1, 11/11/2026). **Pestañas** bajo el encabezado, las mismas de Campañas y temporadas
  (`.planning-tabs` / `.planning-tab` en escritorio, `.planning-segs` sobre `.panel-segs` en móvil, `role="tablist"`): «Lista» (`/clientes`) y «Se pierden»
  (`/clientes/se-pierden`), con el número de clientas en riesgo y perdidas en el último año en `.planning-count` (no sale hasta tener el dato). Una pestaña que
  no existe vuelve a la lista. El bloque de registradas y anónimas y la barra de filtros son solo de «Lista». La tercera pestaña es «Estadísticas» (`/clientes/estadisticas`, ver **Clientes, estadísticas**); la cuarta es «Zonas» (`/clientes/zonas`, ver **Clientes, zonas**). En móvil, con cuatro pestañas, el control segmentado (`.planning-segs.is-four`) no se parte en dos líneas: sin salto, botones de `text-sm-plus` y 4 px de relleno lateral.
  **Estado** (lo calcula el servidor en `utils/clientStatus.js` y llega en `/api/clients/purchases` como `status` y `longAgo`): habitual = 3 compras o más y
  vino en los últimos 8 meses; en riesgo = habitual con 8–12 meses sin venir (desde el 13/11/2026; antes, 6); perdida = más de 12 (`longAgo` si son más de 24); nueva = menos de 3 compras y la
  primera en los últimos 12 meses; ocasional = el resto con compras. Pastilla `.client-status` (`text-xs` 600, radio 99, padding 2 × 9 px) con el texto siempre
  («Habitual», «En riesgo», «Perdida», «Nueva», «Ocasional»; el color solo ayuda): habitual `--rm-positive-tint` / `--rm-positive`; en riesgo `--rm-orange-tint` /
  `--rm-orange-ink`; perdida `--rm-negative-tint` / `--rm-negative`; nueva y ocasional `--rm-tint` / `--rm-nav` (ocasional en 500). En la lista móvil la pastilla
  va a la derecha de la fila. **«Se pierden»** (`ClientsLost`, `.data-card.clients-lost`): arriba (`.clients-lost-top`, padding 20 × 24 px, 16 en móvil) el texto
  que explica la regla en `text-md` `ink-2` (máx. 40 rem), «N en riesgo · N perdidas en el último año» con las cifras en 600 `ink`, y a la derecha (ancho completo en
  móvil) el interruptor `.panel-btn` «Ver también las de hace más de dos años (N)» con `aria-pressed`. Por defecto solo en riesgo y perdidas del último año; primero
  en riesgo, luego perdidas, luego (si se piden) las de hace más de dos años, y dentro de cada grupo de la que más gastó a la que menos. Tabla `.clients-lost-row`:
  Nombre · Ciudad · Estado · Compras · Total gastado (600) · Ticket medio (`ink-2`) · Última compra · Sin venir («9 meses», «2 años y 7 meses», `ink-2`), rejilla
  `minmax(0,1.6fr) minmax(0,1fr) 96px 72px 112px 104px 108px minmax(7rem,0.9fr)`, 62 rem como mínimo dentro de `.clients-scroll`, filas de 52 px y cabecera de 44 como
  en la lista, paginación de 12 «clientas». Móvil: la lista de clientes (`.clients-item` con avatar), «Oliva · 12 compras · 1.234,00 €» y «Última 01/02/2026 · 9 meses
  sin venir», con «Ver más clientas». Sin resultados: «No hay clientas en riesgo ni perdidas.»; cargando y error, `TablePlaceholder`. Sin teléfono (decisión: se
  busca en el programa de caja; la app no carga datos de contacto).
- **Ficha de clienta** (F7, tanda 2, 13/11/2026; `/clientes/ficha/:id`, `pages/clientProfile/`, textos en `utils/clientProfile.js`, datos de
  `/api/clients/:id/profile`). **Cómo se abre:** en la tabla de «Lista» y de «Se pierden» el nombre es un enlace (`.clients-link`: color heredado, al pasar
  `--rm-orange-ink` subrayado, foco `--rm-focus-ring`) y, con el ratón, toda la fila (`.is-link`, `cursor: pointer`; `useOpenClient` no navega dos veces si el
  clic fue en el enlace). En móvil toda la fila `.clients-item.is-link` es el enlace, con `bi-chevron-right` `ink-2` al final, `--rm-row-hover` al pasar y anillo
  de foco por dentro. El enlace lleva la pestaña de origen; arriba, `.panel-link.profile-back` («‹ Clientes» o «‹ Se pierden», 44 px de alto) vuelve a ella (solo esas dos rutas).
  **Página** (`.profile-page`, 24 px entre bloques; en móvil 14 px y el margen negativo de Clientes): `.panel-heading` con el lugar en `.panel-period` (regla de
  `clientMeta`), el nombre en `.panel-title` y, a 10 px, `.profile-meta` (`text-sm-plus`, `ink-2`) con la pastilla `.client-status` y «Clienta desde el dd/mm/aaaa».
  **Cifras** (`.panel-card.profile-kpis-card`, padding 22 × 28 px; 16 px en móvil): rejilla `.profile-kpis` (`auto-fit`, mínimo 10 rem; dos columnas en móvil) con
  `.panel-label` + `.panel-stat` + `.panel-muted`: Total gastado, Compras («58 prendas · 1 devuelta (45,00 €)»), Ticket medio, Última compra («Hace 3 meses») y,
  solo si debe algo, Pendiente de cobro con la nota de lo perdido (regla de Cobros: más de dos años no suma) y `.panel-link` «Ver en Cobros». Sin margen ni beneficio.
  **Compras por año** y **Lo que compra**, dos `PanelCard` en `col-xl-6` (del mismo alto). Años: `.profile-year` (rejilla `6.25rem 1fr 6rem 6.5rem`, 14 px; en móvil
  `5.5rem 1fr 4.25rem 4.5rem` a 8 px y `text-sm-plus`), del más reciente al primero, barra `.panel-track` + `.panel-fill` al mejor año, importe redondeado en 600 y
  tickets en `ink-2`; un año sin compras, «0 €» y «Sin compras» en `ink-3` (`.is-empty`). **Mes a mes** (13/11/2026): un año con más de una compra lleva delante
  del número un botón `.profile-year-toggle` (flecha `bi-chevron-right` en `ink-2`, `bi-chevron-down` en `--rm-orange` abierto, como en Planificación; 32 px de alto,
  44 px en móvil; `aria-expanded`, `aria-controls` y nombre «2026, mes a mes»; foco `--rm-focus-ring`); los años sin flecha sangran el número 22 px para alinearse.
  Abierto, debajo va `.profile-months` (lista «2026 mes a mes», líneas `--rm-line-soft` arriba y abajo, 8 px entre filas) con **solo los meses que tienen algún
  ticket**, del más reciente al más antiguo, en la misma rejilla (`.profile-year.is-month`, `text-sm-plus`, el mes en 500 `ink-2`): barra al mejor mes de ese año,
  importe y compras. Se pueden abrir varios años a la vez (sirve para comparar meses). Los meses se calculan en el navegador con los tickets que ya trae la ficha
  (`monthRows`, mismas reglas que el servidor: importe = sus líneas sin cobros; compra = ticket con una prenda o arreglo vendido), así que suman lo del año. Lo que compra: el reparto `.panel-split` de Inicio y un `Segments`
  (`.profile-segs`, botones a partes iguales) Marca / Familia / Talla / Color con las 5 primeras en `.panel-rank`; marca y familia ordenadas y medidas por importe,
  talla y color por prendas (la cifra en 600 es la del orden). **Tickets** (`.data-card.profile-tickets`): título y, a la derecha, «N tickets» y,
  con algún filtro, «Con estos filtros: **5 tickets · 735,00 €**» (`.cash-filtered`, `role="status"`) (`.profile-tickets-top`, 20 × 24 px). Debajo, la barra de
  filtros del patrón «Más filtros en listas»: buscador «Prenda, marca o n.º de ticket», Año (`.profile-year-filter`, 10 rem; los años de sus tickets) y «Más filtros»
  con Importe del ticket (€), Prendas, Fecha, Marca, Familia, Sección, Talla y Color (solo lo que ha comprado), Mostrar (Todos / Solo con devoluciones / Solo con
  pendiente, este también con lo perdido) y Ordenar por (más reciente, más antiguo, la compra más grande, la más pequeña, más prendas). Marca, familia, sección,
  talla y color: el ticket lleva alguna prenda así (un descuento o un arreglo no cuentan). Todo en el navegador (`filterProfileTickets`); cambiar un filtro vuelve
  a la página 1; sin resultados, «No hay tickets con estos filtros.». En móvil, buscador a ancho completo y Año + «Filtros (N)» en `.clients-selects` con la hoja.
  Tabla `.profile-ticket-row` (`1.75rem 6rem 6.5rem 1fr 7.5rem 7.5rem 8.5rem`, 54 rem como mínimo dentro de `.sales-scroll`): botón `.cash-toggle` («Prendas y
  pagos del ticket N») · Fecha · N.º · «Lleva» («2 prendas · 1 devuelta · 1 arreglo», `ink-2`) · Total (600) · **Cobrado** (`ink-2`; la suma de sus pagos, como en
  Cobros; «—» si no tiene ningún pago apuntado) · Pendiente (con `.cash-lost` «Perdido» si es de hace más de dos años; «—» si no debe), 12 por página con
  `Pagination`. Pulsar la fila la despliega con `TicketDetail` (`components/table/TicketDetail.jsx`, el mismo que los pendientes de Cobros, región «Detalle del
  ticket N»): las líneas (`.cash-garment`: «Abrigo · Lois · T. M · Marino · 2 uds.», sin «Sin marca»; una devolución, «Jersey · devuelta») y debajo **los pagos**
  (`.cash-payment`: fecha · forma de pago · importe; «Este ticket no tiene pagos.» si no hay). Móvil: `.m-list` con `.cash-pending-head` (fecha en 600, «Ticket N ·
  lo que lleva» y «Cobrado X · Pendiente Y» debajo, total a la derecha y flecha), 12 y «Ver más tickets (N)». **Estados:** cargando, siluetas (cabecera, cuatro `is-stat`, dos
  `is-chart`); error, `CardError`; id mal puesto o 404, «Esta clienta no existe.» (sin pedir nada si el id no es un entero); sin compras ni tickets, la cabecera y «Esta
  clienta no tiene compras.». Nada de teléfono, NIF, email ni domicilio.
- **Clientes, estadísticas** (F7, tanda 3, 13/11/2026; pestaña «Estadísticas», `pages/clientStats/`, textos en `utils/clientStats.js`; decisiones en
  `docs/adaptacion/F7-ESTADISTICAS.md`). Una sola petición sin parámetros (`/api/statistics/clients/overview`) y **sin selector de periodo**: lo que
  depende del tiempo va por años o con su propio control. Solo recuentos e importes de grupos, ningún nombre. `.stats-page` (24 px entre bloques; 14 px en
  móvil, con las tarjetas a 16 px de padding). De arriba abajo: (1) **Resumen** en la tarjeta de cifras de la ficha (`.profile-kpis-card`): clientas con
  compras, compraron en el último año (con su %), nuevas este año y «Ventas con clienta registrada» de los últimos 12 meses («Sin datos suficientes» si
  no se puede calcular). (2) **«Nuevas y que vuelven, por año»** a ancho completo (`.stats-card`, `.stats-chart` de 300 px, 240 en móvil): barras
  **apiladas** con las nuevas abajo en `--rm-orange` y las que ya habían comprado encima en `--rm-compare` (esquinas de 5 px solo arriba; 3 en móvil),
  leyenda con `.panel-dot.is-a` / `.is-b` a la derecha del título, eje Y de recuentos con pasos de 1, 2 o 5 (`countScale`, 4 tramos como mucho), eje X
  «2011» (móvil «’11»), el año en curso con asterisco; los textos de los ejes por CSS (`.stats-chart .recharts-cartesian-axis-tick-value`, `ink-3`,
  `text-2xs-plus`, `text-3xs` en móvil). Tooltip `.chart-tooltip`: recuentos de cada grupo y, bajo una raya `--rm-line-soft`, lo que compró cada uno y
  lo vendido sin clienta. Debajo, las notas `.stats-foot` (`text-xs-plus`, `ink-3`, sobre blanco): el primer año con datos y «* 2026, hasta hoy.». **Por meses** (13/11/2026): pulsar la barra de un año
  (cursor de mano, `.is-clickable`) o elegirlo en el `FieldDropdown` «Año» (`.stats-year-field`, 11 rem, `large` en móvil; existe porque las barras de
  Recharts no reciben el foco) pinta la misma gráfica con los meses de ese año (`monthBars`: «ene», en móvil la inicial; el mes en curso con
  asterisco), título «Nuevas y que vuelven en 2026, por mes» y un `.panel-btn` «‹ Todos los años» para volver. Nueva, en un mes = primera compra ese mes.
  (3) **«Cuántas veces compran»** y (4) **«Concentración»** en una fila (`col-xl-6`, mismo alto). Frecuencia: una fila `.stats-freq` por grupo (1, 2,
  3–5, 6–10, 11–15, 16–20, más de 20) con nombre y «N clientas · X %» (`.stats-sub`, `text-xs-plus`, `ink-2`, sin partir), `.panel-track` con la parte del dinero y,
  a la derecha, importe redondeado (600) y su % (`.stats-num`); abajo, con `mt-auto` y `.panel-divider`, dos KPI (`.stats-kpis`): las medianas de días
  entre compras. Concentración: `Segments` «Últimos 12 meses / Desde siempre» (por defecto el primero; a ancho completo en móvil), y por cada grupo (10 %
  y 20 %) la etiqueta, la cifra en serif `.stats-share` (`display-md`, `display-sm` en móvil), «N de M clientas · X €» en `.panel-note` y una
  `.panel-track.is-thin`; abajo la parte sin clienta registrada. (5) **«Estado de las clientas»** y (6) **«Por año de su primera compra»** en otra fila.
  Estado: tabla `.stats-status-row` (Estado · Clientas · % · Últimos 12 meses · Desde siempre; rejilla `minmax(0,1.6fr) 4.5rem 3.75rem 7.25rem 7.5rem`,
  filas de 46 px, importes redondeados con «−» si son negativos, fila de Total en 600) con la pastilla `.client-status`; las dos filas de perdidas llevan
  la misma pastilla «Perdida» y debajo «De 12 a 24 meses sin venir» / «Más de 2 años sin venir». En móvil, lista `.stats-m-item` (pastilla y «N · %» a
  la izquierda; importe de los últimos 12 meses y «X € desde siempre» a la derecha). Cohortes: tabla `.stats-cohort-row` (Año · Nuevas · Volvieron ·
  Siguen viniendo; en móvil «Siguen»), del año más reciente al más antiguo, número en 600 con el % debajo, filas de 52 px, 8 por página con el
  `Pagination` sin extremos («años»; `.stats-table.is-paged` reserva el alto de 8 filas) y la nota que explica «volvieron» y «siguen viniendo».
  Estados: cargando, siluetas con la forma de cada tarjeta (nunca ceros); error, el `CardError` en una sola tarjeta; sin clientas con compras,
  «Todavía no hay clientas con compras.» en `.sales-state`.
- **Clientes, estadísticas: registradas y anónimas, y clientas en campañas** (ideas 8 y 9, 03/12/2026; `pages/clientStats/GroupBlocks.jsx`, textos
  en `utils/clientGroups.js`). Una fila más al final de la pestaña con dos tarjetas (`col-xl-6`, del mismo alto; apiladas por debajo de 1200 px). Cada
  una tiene **su propia petición** (`/statistics/clients/groups` y `/clients/campaigns`, lanzadas a la vez que el overview) y su propio estado: cargando,
  siluetas `.panel-skeleton` dentro de la tarjeta con `role="status"`; error, el `CardError` solo en esa tarjeta (el resto de la pestaña sigue).
  **«Registradas y anónimas»** (nota «Qué compra cada grupo»): a la derecha el mismo `Segments` «Últimos 12 meses / Desde siempre» que Concentración
  (por defecto, 12 meses; en móvil, a ancho completo con `.profile-segs`). Tres tablas con la misma rejilla `.groups-row` (nombre · Registradas ·
  Anónimas; `minmax(0,1fr) 7rem 7rem` a 12 px, en móvil `5.5rem 5.5rem` a 8 px y `text-sm-plus`; filas de 46 px con borde `--rm-line-soft`, cabecera
  de 36 px en `text-xs-plus` 600 `ink-2`, cifras a la derecha y tabulares): **Resumen** (Vendido, Parte de las ventas, Ticket medio, Tickets y
  Devuelto, una cifra en 600 por celda), **Sección** (Mujer / Hombre / Unisex) y **Familia** (las 8 que más suman entre los dos grupos y «Otras
  familias»), estas dos con la parte en 600 y el importe debajo en `.stats-sub`. Un dato que no se puede calcular es «—», nunca 0 %; un negativo lleva
  «−». Debajo, `.stats-foot` explica que lo vendido es neto y que las familias son solo prendas. Sin ventas en la ventana: «No hay ventas en este
  periodo.» en `.sales-state`.
  **«Clientas en campañas»** (nota «Clientas registradas que compraron en cada campaña»): tabla `.campaigns-row` (Campaña · Clientas · Nuevas ·
  Ya compraban; `minmax(0,1fr) 4.5rem 5rem 6.5rem`, filas de 56 px): el nombre de la edición en 600 cortado con «…» y debajo las fechas con el año
  (`formatBucketRange`) y, si está en curso, la pastilla `.campaign-pill` «En curso»; Nuevas con su % debajo. La más reciente primero, 10 por página con
  el `Pagination` sin extremos («campañas»; `.campaigns-table.is-paged` reserva el alto de 10 filas). En móvil, lista `.stats-m-item` (nombre y fechas a
  la izquierda; «N clientas» y «N nuevas · %» a la derecha). Pie `.stats-foot`: qué es «nueva», el asterisco del primer año con datos (todas cuentan
  como nuevas) y que la campaña en curso cuenta hasta hoy (solo las frases que tocan). Sin campañas empezadas: «Todavía no hay campañas que hayan
  empezado.».
- **Clientes, zonas** (F7, tanda 4, 17/11/2026; pestaña «Zonas», `pages/clientZones/`, textos en `utils/clientZones.js`; decisiones en
  `docs/adaptacion/F7-ZONAS.md`). Una petición sin parámetros (`/api/statistics/clients/zones`), sin selector de periodo. Solo grupos (provincia, población,
  tramo de CP): nunca un nombre ni un dato de contacto. Reutiliza `.stats-page` y las piezas de Estadísticas (`Kpi`, `.stats-freq`, `.panel-track`,
  `.stats-pages`). De arriba abajo: (1) resumen en `.profile-kpis-card` (clientas con compras y activas, poblaciones, provincias, % con zona conocida);
  (2) «Locales y visitantes» a ancho completo: filas `.stats-freq` «En Oliva» / «Resto de Valencia» / «Fuera de Valencia» / «Sin zona conocida» (nombre y
  «N clientas · X %», barra con la parte del dinero, importe redondeado en 600 y su %); (3) «Provincias» y «Códigos postales» en `col-xl-6` (mismas filas, 8 por
  página con `Pagination` sin extremos; el CP lleva «467xx» y debajo su provincia; nota `.stats-foot` con las clientas que no entran); (4) «Poblaciones» a ancho
  completo: tabla `.zones-city-row` (Población · Provincia · Clientas · Activas · Tickets · Total · %, rejilla `minmax(0,1.5fr) minmax(0,1fr) 5rem 4.5rem 4.5rem 6.5rem 4.5rem`,
  filas de 46 px, cifras tabulares a la derecha, texto largo con «…»), 10 por página; en móvil, lista `.stats-m-item` («Provincia · N clientas · N activas» e
  importe y % a la derecha). Provincia que falta = «—». Estados: cargando, siluetas (nunca ceros); error, `CardError` en una tarjeta; sin clientas con compras,
  «Todavía no hay clientas con compras.» en `.sales-state`.
- **«Más filtros» en listas** (11/11/2026; Clientes «Lista» y «Se pierden», Cobros): el mismo patrón que Ventas, en una pieza común
  (`components/MoreFilters.jsx` + `hooks/useMoreFilters.js`) que recibe la lista de campos (`range` desde–hasta numérico, `dates` desde–hasta de fechas,
  `select`). En la barra van 3 o 4 filtros que se aplican **al momento**; el resto, en «Más filtros» (`.panel-btn.is-soft`, con el número de filtros puestos
  «Más filtros (2)»; un rango cuenta como uno), un panel `.filters-panel.sales-panel` con la rejilla `.sales-panel-grid` (un desde–hasta de fechas, `.is-dates`, ocupa dos columnas: en una se cortaba «dd/mm/aaaa») y «Limpiar filtros» / «Aplicar»; dentro de
  una tarjeta, con 24 px de margen lateral (`.list-panel`). En móvil, un `.m-btn` «Filtros (N)» abre la hoja «Filtros» (`BottomSheet`, campos `.sheet-field` de 48 px,
  «Limpiar» / «Ver resultados»). Todo se filtra y ordena **en el navegador** sobre lo ya cargado (`utils/listFilters.js`, funciones puras con tests); cambiar un
  filtro vuelve a la página 1. Los filtros no se recuerdan al salir (decisión). Campos numéricos en la barra (`BarRange` / `BarNumber`, `.bar-number`): la palabra dentro como
  en los desplegables e inputs de 2,75 rem (3 en móvil) a la derecha con cifras tabulares, «Meses sin venir [8] a [24]» (hasta vacío = sin tope, «∞»).
  **Lista**: barra = buscador, Provincia, Ciudad (estas tres las filtra el servidor) y **Estado** (`.clients-status`, 11,5 rem; Todos, Habitual, En riesgo, Perdida,
  Nueva, Ocasional, Sin compras); panel = Compras, Total gastado (€), Ticket medio (€), Última compra, Clienta desde (primera compra) y Ordenar por (nombre, más / menos
  gastado, más compras, última compra reciente o antigua, clienta desde hace más tiempo, ticket medio). «Limpiar filtros» de la barra quita también estos. En móvil,
  Estado y «Filtros» comparten fila (`.clients-selects`). **Se pierden**: barra = buscador (nombre, ciudad o CP), **Meses sin venir** (8 a 24 por defecto) y **Compras
  mínimas** (3); panel = Provincia, Ciudad (las de la lista), Total gastado, Ticket medio, Última compra y Ordenar por (por defecto en riesgo, perdidas del último año,
  perdidas de hace más de dos años y el resto, y dentro de cada grupo más gastado primero). Sustituye al antiguo interruptor «Ver también las de hace más de dos años»
  (ahora es dejar vacío el «a»). Los extremos de «Meses sin venir» se comparan por fecha, como la regla del servidor (desde 6 = antes del mismo día de hace 6 meses; hasta 24 = desde el mismo día de hace 24 meses), así que por defecto salen justo las que cuenta la pestaña. En móvil, buscador, Meses sin venir, Compras mínimas y «Filtros» van uno por línea (con «Filtros» al lado no se veía el número), y la línea «Oliva · 12 compras · 1.234,00 €» se parte en dos (`.clients-item-meta.is-wrap`) antes que cortar el importe. La línea de recuento cuenta lo que queda («270 clientas · 145 en riesgo · 125 perdidas»); «Volver a lo de siempre» restablece todo; sin
  resultados, «No hay clientas con estos filtros.». La etiqueta de estado sigue siendo la regla fija del servidor; el número de la pestaña, también. **Cobros,
  pendientes**: barra (bajo el total, sin padding arriba) = buscador (clienta o n.º de ticket) y Clienta (Todas / Registradas / Sin registrar); panel = Pendiente (€),
  Total del ticket (€), Días desde la venta, Fecha de la venta y Ordenar por (más antiguo, más reciente, más pendiente, ticket más caro, clienta A–Z). Con algún filtro,
  bajo el total sale «Con estos filtros: X € en N tickets» (sin los perdidos) y «Por persona» se calcula sobre lo que queda; sin resultados, «No hay pendientes con
  estos filtros.». **Cobros, día a día**: dos desplegables sobre la tabla (`.cash-day-filters`, 14 rem): Días (Todos / Con ventas o cobros / Con diferencia) y Ordenar
  (más reciente, más antiguo, más neto, más vendido, más diferencia); caben, así que no hay «Más filtros». Sin días, «No hay días con estos filtros.».
- **Desplegable de campo** (`FieldDropdown`, `.panel-select`; en Clientes, Gastos, Comparativa, la barra, el panel y la hoja de Ventas y el diálogo de campañas y temporadas): sustituye al `<select>` nativo, cuya lista emergente
  la dibuja el navegador, no se puede estilar y solo se abre al pulsar sobre el propio `select`. Todo el campo (`.panel-select-toggle`, con la
  misma forma que `.panel-field.is-labelled`) es el botón: la palabra, el valor y la flecha abren la lista. Al abrir, borde y anillo
  naranjas y la flecha gira. Lista (`.panel-select-menu`): superficie blanca, borde `--rm-line`, radio `--rm-radius`, `--rm-shadow-raised`,
  padding 6 px, empieza donde empieza el campo y es al menos igual de ancha (el de Ciudad crece hacia la izquierda para no chocar con el borde
  de la tarjeta), con 13 rem de alto como máximo y barra de desplazamiento fina: cabe en la tarjeta incluso en el estado «sin resultados».
  Opciones de `text-md` con radio `--rm-radius-sm`; al pasar el cursor, `--rm-tint`; la elegida, `--rm-orange-tint`, `--rm-orange-ink` y
  600. Con `large` (móvil) las opciones miden 44 px y usan `text-lg`. Teclado: Enter o ↓ abren, flechas mueven, Enter elige, Escape cierra y
  el foco vuelve al campo. Con `id` el botón lo recibe, para que una `<label htmlFor>` externa apunte a él; con `disabled` no se abre. Nombre accesible «Provincia: Todas»; el botón lleva `aria-haspopup="listbox"`, la lista `role="listbox"` y cada opción `role="option"` con `aria-selected`.
- **Comparativa** (`.compare-page`, 24 px entre bloques en escritorio, 14 px en móvil con el mismo margen negativo que Clientes). Encabezado
  `.panel-heading` con «Dos periodos, uno al lado del otro» en `.panel-period`. No lleva el enlace «‹ Más» del artboard móvil, igual que
  Clientes. Los datos salen de `/api/statistics/compare` (A y B: resumen, ventas por día; y el desglose por marca, familia, sección,
  talla y color, todas las filas ordenadas por A; el color sin definir sale como «Sin color»); los días, semanas, meses y años se agrupan
  en el navegador (`utils/compare.js`), así que cambiar Días/Semanas/Meses/Años o Marca/Familia/Sección/Talla/Color no pide nada al servidor.
  Barra de periodos (`.compare-controls`, tarjeta con la rejilla `auto · 1fr · vs. · 1fr`, 20 px): «Comparar» con Fechas / Campañas /
  Temporadas / **Mañana y tarde** (`.panel-segs`; la cuarta, ver **Comparativa, «Mañana y tarde»**) y dos campos con punto naranja (A) o `--rm-compare` (B) y su etiqueta encima. En Campañas y Temporadas el
  campo (`.compare-select`, 44 px) es un `FieldDropdown` sin palabra interior (`showLabel={false}`): enseña el nombre en 600 y, a la derecha,
  el rango con el año («15 sep – 12 oct 2026», también en móvil; así se distinguen A y B aunque el nombre se corte), y la lista es la de Clientes con el rango en `.panel-select-detail` (`text-sm`, `ink-2`) a la
  derecha de cada opción; la de B se abre hacia la izquierda (`alignEnd`). Solo salen las que ya han empezado. Por defecto A es la última que ya
  terminó (o la que está en curso) y B su edición anterior; al elegir otra A, B vuelve a su edición anterior. En Fechas, los campos
  Desde / Hasta de Ventas (`CustomDates`) con sus avisos; empieza en el último mes cerrado frente al mismo mes del año anterior.
  Mientras la tarjeta mide menos de 996 px (escritorio, container query `compare` sobre `.compare-page`; es el ancho en que
  dos campos Desde / Hasta ya no caben en fila por periodo), igual en las tres opciones, «Comparar» va en columna (Fechas / Campañas /
  Temporadas apiladas) y, en Fechas, las fechas también; en Campañas y Temporadas el campo único de cada periodo se centra en vertical, a la
  altura del botón del medio, y es más alto (mín. 3,75 rem): el nombre entero arriba (puede partirse en dos líneas) y el rango debajo. Los tres bloques se centran en vertical, las tres etiquetas («Comparar», «Periodo A», «Periodo B») quedan a la misma
  altura y «Desde» y «Hasta» se separan 30 px para que su columna mida lo mismo que la de «Comparar»; el «vs.» se centra en vertical
  respecto a los campos. Por debajo de 992 px manda el diseño de móvil, y por debajo de 576 px Desde y Hasta van en columna.
  KPI (`.compare-kpi`, 4 en fila desde 1307 px y 2 por debajo; de 1100 a 1306 px y de 576 a 991 px, con tarjetas anchas, la pastilla va arriba
  a la derecha y la nota «frente a…» (en móvil «2025: X») pasa a la derecha de la cifra, alineada a la derecha; de 992 a 1099 px caben justas
  y no se reparten, y por debajo de 576 px manda el diseño de móvil con la pastilla bajo la cifra): etiqueta en `text-md` 600 con `DeltaPill` a la derecha, cifra en serif
  `display-sm` y «frente a X en 2025» en `text-sm` `ink-2`. En móvil la pastilla baja bajo la cifra, la cifra es `display-xs` y la nota
  pasa a «2025: X». Ticket medio = ventas / tickets. El nombre corto del periodo B es el año si A y B son de años distintos; si no, el nombre.
  Gráfica y desglose (`.compare-main`, 7/5 desde 1368 px, apiladas por debajo (con menos, el nombre del desglose se quedaba en «E…»), tarjetas del mismo alto): la gráfica de barras
  (320 px, 260 en móvil) se baja con `mt-auto`. El control es Días / Semanas / Meses / Años. Días = una barra por día; Semanas = la
  primera desde el primer día del periodo y las demás desde el lunes; Meses = la primera desde el primer día y las demás desde el día 1;
  Años = la primera desde el primer día y las demás desde el 1 de enero (etiqueta «2026»); A y B se emparejan por posición. Etiquetas «6 jul» (móvil «6/7»); los meses llevan el año («ene 22») cuando A o B abarcan más de un año. El tooltip enseña, junto a cada punto de color, el rango exacto de esa barra en su periodo («3 ene – 7 ene 2026», con el año en los dos extremos si cruza de año), no el nombre del periodo. La
  leyenda va bajo el título en escritorio y a su derecha en móvil (solo el año). El desglose en escritorio es una tabla
  (`.compare-row`: nombre · A · B · Diferencia, filas de 47 px, importes redondeados con `formatEurosRound`, A en 600, B en `ink-2`); en
  móvil, una lista (`.compare-item`) con el nombre, «2025: X» debajo y, a la derecha, el importe de A con la pastilla. El control
  Marca / Familia / Sección / Talla / Color (`.is-breakdown`) va en su propia fila bajo el título, a ancho completo, porque cinco
  pestañas no caben junto a él (en la tarjeta estrecha las pestañas se reparten el ancho con 6 px de relleno). El desglose se pagina de 5 en 5 (`BREAKDOWN_PAGE_SIZE`) con el pie de `Pagination` sin extremos
  (`.compare-foot`, sin padding lateral, abajo del todo con `mt-auto`) y «Mostrando 1–5 de 9 marcas»; `.compare-body` reserva el alto
  de 5 filas (16,9375 rem en escritorio, 17,5 rem en móvil) para que las tarjetas no cambien de alto con Sección (2 filas) ni con
  la última página, y la gráfica no se queda con un hueco blanco enorme. Cambiar de pestaña o de periodo vuelve a la página 1. Cargando:
  siluetas por tarjeta; error: `CardError` en una tarjeta; sin dos periodos válidos: «Elige los dos periodos para compararlos.»; desglose sin ventas: «No hay ventas en estos periodos.».
- **Comparativa, «Mañana y tarde»** (F10, `.compare-controls.is-dates.is-dayparts`): A = las mañanas y B = las tardes **del mismo periodo**. Un solo campo
  «Periodo» con Desde / Hasta (`CustomDates`, sin punto de color; por defecto el último mes cerrado) en la rejilla `auto · 1fr` y, debajo, a ancho completo,
  `.compare-dayparts-note` (`.panel-note`): los dos puntos de color con «A: las mañanas» y «B: las tardes» y la frase **«De lunes a viernes: los sábados por
  la tarde no se abre.»**. Para que la comparación sea justa, A y B solo cuentan de lunes a viernes (`weekdays=1`); el filtro «Franja», en cambio, cuenta
  todos los días. Nombres (`DAY_PARTS_NAMES`): leyenda «Mañanas» / «Tardes», corto «Mañana» / «Tarde» (tabla del desglose, móvil) y la nota de las cifras
  «frente a X por la tarde» (en móvil «Tarde: X»). KPI, gráfica (Días / Semanas / Meses / Años, con las dos barras en el mismo tramo) y desglose, los de
  siempre. En móvil la rejilla es de una columna, como en Fechas.
- **Gastos, cabecera y periodo** (`.expenses-page`, 24 px entre bloques; en móvil 14 px y el mismo margen negativo que Clientes). Los datos salen de
  `/api/statistics/expenses` (ingresos = `amount`, gastos = `cost`, beneficio = `profit` de `v_sales`, agrupados por mes o por año en el SQL).
  Cabecera `.expenses-head` (`align-items: flex-end`, `space-between`, 24 px, se parte en dos líneas): a la izquierda `.panel-heading` con
  «Lo que cuesta la ropa que vendes, frente a lo que ingresas» en `.panel-period`; a la derecha, a 12 px, el campo Periodo y el control
  segmentado (`.panel-segs.is-plus`) **Días / Semanas / Meses / Años** (`GRAINS`, el texto es siempre «Meses», sin el año). Periodo es un `FieldDropdown` (`.expenses-period`, 300 px) con el valor en 600; el campo **no se bloquea nunca**: Días, Semanas, Meses y Años trocean el periodo elegido (con «Años», solo los años que toca; «Este año» es una barra).
  Opciones: «Este año · 1 ene – 4 oct 2026», «Una campaña…», «Una temporada…», «Fechas concretas…» y, al final, «Todo, desde que hay datos»
  (sin fechas: el servidor devuelve todo el historial y no sale fila extra); al elegir una de las tres del medio sale una fila propia bajo la cabecera (`.expenses-extra`): un `FieldDropdown`
  (`.expenses-pick`, 384 px, con el rango a la derecha de cada opción) con las campañas o temporadas que ya han empezado, o los campos
  Desde / Hasta de Ventas (`CustomDates`). Por defecto, la última que ya terminó. Todo se aplica al momento; si las fechas no valen no se
  pide nada y se sigue enseñando el último periodo válido con su texto. El rango se recorta a hoy (una campaña en curso no pinta meses futuros).
  El rango se escribe con `formatBucketRange` («1 ene – 4 oct 2026»), no con `formatShortRange`, que pone un punto tras el mes.
- **Gastos, tarjetas de cifras** (`.expenses-kpis`, `ExpensesKpis`): tres `.panel-card.expenses-kpi` en una rejilla de 3 columnas iguales a 24 px
  desde 1200 px y en una columna por debajo (con 3 columnas a 1000 px la cifra de 42 px se salía de la tarjeta; a 1200 px la más ancha, «1.422.692,82 €»,
  ocupa 201 de 221 px). Padding 22 × 26 px, 10 px entre líneas. Etiqueta `.expenses-kpi-label` (`text-sm-plus`, 600) con su cuadradito (`.panel-dot.is-income`
  naranja y `.is-cost` marrón, 10 px, radio 3; Beneficio no lleva), cifra `.expenses-kpi-value` (serif `display-lg`, `line-height` 1; Beneficio en `--rm-positive`, y en `--rm-negative` con pérdidas, siempre con el signo menos)
  y nota `.expenses-kpi-note` (`text-xs-plus`, `ink-3`). Etiqueta y nota llevan `line-height: normal`, como el artboard (con el 1,5 de Bootstrap la tarjeta crecía 10 px).
  Los totales vienen del servidor (no se suman las filas redondeadas) y los porcentajes son gastos / ingresos y beneficio / ingresos con un decimal («0,0 %» sin ingresos).
- **Gastos, gráfica «Ingresos y gastos por mes»** (`ExpensesChart`, `.expenses-card`): tarjeta con padding 24 × 26 px y 22 px entre bloques. Gráfica y tabla comparten
  fila (`.expenses-main`): en 7/12 y 5/12 desde 1440 px y apiladas por debajo (con menos, la tabla no cabe en 402 px); las dos miden lo mismo. Cabecera con el título («por día», «por semana», «por mes» o «por año», según el control) y la leyenda a la derecha (16 px, `text-xs-plus`, `ink-2`, cuadraditos `.panel-dot`). La gráfica (`.expenses-chart`) va pegada abajo y **se estira** (`flex: 1 1 20,875 rem`, mínimo 20,875 rem, 15,625 en móvil; `ResponsiveContainer` al 100 %): las dos tarjetas miden lo mismo y la gráfica ocupa lo que la tabla deje, así que no queda hueco blanco. Ingresos (`--rm-orange`) y Gastos (`--rm-cost`) agrupados con 4 px entre las dos, esquinas 5/5/2/2, máximo 30 px, `barCategoryGap="10%"` (en Recharts el porcentaje
  cuenta por cada lado, así que 10 % deja las barras en el 80 % del hueco del mes), rejilla horizontal `--rm-line-soft`. Eje Y de 52 px + 12 de separación
  (`tickSize={0}`: Recharts suma 6 px de marca aunque no se dibuje), letras `text-2xs` en `ink-3`; eje X con una etiqueta por barra en `text-2xs-plus` (siempre `interval="preserveStartEnd"` con `minTickGap` 4: salen todas si caben y, si no, solo las que no se pisan;
  así también con etiquetas «Ene 25» o con 70 meses). Los textos de los ejes, por CSS. Escala del eje Y (`yAxisScale`): el paso es el primero de 5.000, 10.000, 20.000, 25.000, 50.000,
  100.000, 200.000, 250.000, 500.000… (1, 2, 2,5 y 5 por una potencia de diez, mínimo 100: con días y semanas los importes son pequeños y un mínimo alto dejaba las barras diminutas; con todo a cero, 0 y 5.000) para el que mayor ÷ paso ≤ 4 (≤ 6 en días: con 2.300 de pico, el eje llega a 2,5 mil y no a 3 mil), y el tope el múltiplo del paso por encima del mayor.
  «Mayor» es el mayor entre ingresos y gastos: nada impide un coste superior al precio. Etiquetas «0», «500», «1,5 mil», «10 mil», «1.500 mil». Los días, semanas, meses y años sin ventas del periodo salen con las barras
  a 0. Semanas: la primera desde el primer día del periodo y las demás desde el lunes (el SQL manda los días y `utils/expenses.js` los suma, como en Comparativa); etiqueta «28 sep»,
  nombre del tooltip «28 sep – 4 oct 2026». Tooltip de Recharts con el nombre completo («Septiembre», con el año si el periodo cruza años) y los dos importes con dos decimales.
- **Gastos, tabla «Mes a mes»** (`ExpensesTable`, `.expenses-card.is-table`): tarjeta de 24 × 26 px con 14 px entre bloques, en 5/12 desde 1440 px y del mismo alto que la gráfica. Título
  «Día a día», «Semana a semana», «Mes a mes» o «Año a año». Es una tabla con roles (`role="table"` / `row` / `columnheader` / `cell`) y `aria-label`; la primera cabecera lleva «Periodo» solo para lectores
  (`visually-hidden`). Rejilla `.expenses-row`: `minmax(6rem,1.2fr) 4.25rem 4rem 4.25rem 3.5rem` a 10 px (no la del artboard, que dejaba 34 px al nombre y pisaba «Septiembre*»;
  con esta cabe justa en los 402 px de la tarjeta a 1440 px, también con la barra de scroll y «28 sep – 1 oct»), `white-space: nowrap`. Cabecera de 32 px sin borde (`text-xs`, 600, `ink-2`); filas de 42 px (`text-sm-plus`) con
  borde superior `--rm-line-soft`, también la primera. Orden del más reciente al más antiguo. **La tabla enseña siete filas a la vez** (`TABLE_ROWS`) y pagina con el `Pagination` de Comparativa, sin extremos (`.expenses-tail`: la nota del asterisco y, debajo, «Mostrando 1–7 de 295 días» y «Página 1 de 43»; `padding: 0.875rem 0 0`). Con más de siete filas `.expenses-table.is-paged` reserva el alto de cabecera + 7 filas, para que la última página no cambie el alto de las tarjetas; con siete o menos no hay pie de paginación. Cambiar de control o de periodo vuelve a la página 1 (`key` en el componente). No hay scroll interno. En días, el nombre lleva el día de la semana, «Domingo 19 jul» (cabe en la columna incluso con «Miércoles 30 sep»); en semanas, «21 – 27 sep» o «28 sep – 1 oct» (sin año ni asterisco). Nombre en 500 con la inicial en mayúscula (si el periodo cruza de año, la forma corta
  con año, «Sep 25», porque «Septiembre 2025*» no cabe); Ingresos normal; Gastos en `ink-2`; Beneficio en 600 y `--rm-positive` (`--rm-negative` con pérdidas, con el signo menos y la pastilla del % bajo); los tres con `formatEurosRound`. El % es beneficio / ingresos
  con un decimal en 600 y `--rm-nav`; por debajo de `LOW_MARGIN` (42 %) va en pastilla (2 × 8 px, radio 99, `--rm-orange-tint`, `--rm-pill-mujer-ink`). La pastilla se decide con el mismo
  número que se lee (41,96 % se ve «42,0 %» y no la lleva). Un mes sin ventas enseña «0 €» y «—», sin pastilla. El asterisco marca el último mes si el periodo acaba antes de que acabe
  el mes y el primero si empieza a mitad; el pie (`.expenses-foot`, `mt-auto`, `text-xs-plus`, 1,5, `ink-3`) lo explica: «* Septiembre, hasta el día 28.», «* Marzo, desde el día 15.»,
  «* Septiembre, del día 5 al 20.»; en años, el primero y el último si el periodo no los cubre enteros: «* 2026, hasta el 28 de septiembre.», «* 2024, desde el 3 de febrero.»,
  «* 2026, del 5 de marzo al 20 de mayo.». Con «Todo, desde que hay datos», el primer mes y el primer año se toman enteros (sin nota de inicio). Detrás va siempre la frase de las rebajas, también en móvil.
- **Gastos, estados** (`expensesState`, `ExpensesSkeleton`): la cabecera, el campo Periodo, el control y la fila de campaña o fechas se quedan siempre. **Cargando** (también mientras llega la lista de
  campañas o temporadas): las tres tarjetas, la gráfica y la tabla pasan a siluetas `.panel-skeleton` con la forma de cada una y **el mismo alto que las reales** (tarjetas de cifras de 139 px; la
  tabla dibuja una fila por mes del periodo, con tope de 7 (una por año o por semana en esos controles, siete en días), más una silueta de pie de paginación si habrá más de siete (`periodCount`); el título mide 18 px). Nunca ceros ni datos del periodo anterior. **Error** (de los datos o de la lista de campañas o
  temporadas): el `CardError` de siempre en una sola tarjeta que sustituye a las tres secciones; un error gana a los datos antiguos. **Sin ventas en el periodo**: las tres tarjetas con «0,00 €» y
  «0,0 %» y, en lugar de la gráfica y la tabla, una tarjeta con «No hay ventas en este periodo.» (`.sales-state`), también en «Años». **Periodo sin elegir o no válido**: no se pide nada, se sigue
  enseñando el último periodo válido con su texto y bajo los campos sale el aviso (el de los campos de fecha, o «Elige las dos fechas del periodo.» en `.panel-note`).
- **Gastos en móvil** (<992 px, `.expenses-page`): 14 px entre bloques y el mismo margen negativo que Clientes (contenido en 6 × 16 × 24 px). Cabecera con las reglas móviles de
  `.panel-heading` (subtítulo de `text-sm`, «Gastos» en `display-sm`, a 4 px). Sin enlace «‹ Más». Periodo es un `FieldDropdown large` (48 px, radio 14, padding 0 14 px, etiqueta de `text-sm`, valor de
  `text-lg` en 600, flecha oculta); con campaña, temporada o fechas, la fila de debajo con el mismo campo y `CustomDates` en columna (campos de 48 px). El control segmentado ocupa todo el ancho, con las cuatro
  opciones (Días / Semanas / Meses / Años) a partes iguales (botones de 44 px y `text-md`, contenedor de 4 px y radio 12). Las cifras van en **una sola tarjeta** (`.expenses-kpis-card`, padding 0 16 px) con tres bloques
  (`.expenses-kpi-block`, padding 16 × 0, 4 px entre líneas, borde superior `--rm-line-soft` salvo el primero): etiqueta, cifra en serif de **34 px** (`--rm-display-xs-plus`, token nuevo, `line-height` 1) y
  nota; la del segundo bloque es más corta: «Lo que costó la ropa vendida · 51,6 %». La silueta de carga usa la misma tarjeta, con la cifra a 34 px.
- **Gastos en móvil, gráfica y tabla** (<992 px, `ExpensesChart compact`, `ExpensesTable compact`): tarjetas con padding 16 px; la de la gráfica a 14 px entre bloques y la de la tabla a 10. Gráfica: el título (15 px, 600) y,
  **debajo**, la leyenda (`text-xs`, `ink-2`, cuadraditos de 9 px, 5 px de separación, 14 px entre elementos; `.expenses-card-head` pasa a `display: contents`). Zona de dibujo de **220 px**, eje Y de 44 px
  (52 con los 8 px de separación) con letras de `text-3xs` (10 px, token nuevo), barras con 2 px entre las dos, `barCategoryGap="7%"` (≈ 42 % del mes cada una), máximo 22 px, esquinas 4/4/2/2, etiquetas
  del eje X de 10 px a 8 px; la misma escala del eje Y que en escritorio. Tabla «Mes a mes» con **cuatro columnas** (la de Gastos se oculta por CSS, `.expenses-cell-cost`): `minmax(0,1fr) 4.5rem 4.5rem 3.75rem` a 6 px
  (el artboard usa 76/76/56 y partía «40,0 %» en dos líneas; aquí todo en una línea con `nowrap`), cabecera de 30 px (la de `text-xs`, primera columna vacía), filas de 44 px como mínimo, nombre en 500 cortado con «…»,
  pastilla con padding 2 × 7 px. Pie a 4 px de la tabla con el texto corto: «En rebajas el porcentaje baja porque se vende con descuento.» (detrás de la nota del asterisco). Las siluetas de carga móviles miden lo
  mismo que lo real (gráfica de 250 px, filas de 44, cabecera de 30).
- **Calendario** (`.calendar-page`, 24 px entre bloques en escritorio, 14 px en móvil con el mismo margen negativo que Clientes, aquí de −14 px
  arriba y −8 px abajo). Rejilla propia de CSS (sin librería): la lógica (semanas empezando en lunes, tramos de cada campaña por semana con
  su carril, eventos del mes, próximas fechas) vive en `utils/calendar.js` con tests y los componentes solo pintan (`CalendarGrid`,
  `CalendarCompact`, `CalendarToolbar`). Los datos son los de `/campaigns` y `/seasons`; las fechas llegan como `YYYY-MM-DD` y se leen
  con `parseISO` (fecha local, no UTC).
  Escritorio: encabezado `.calendar-head-row` con el `.panel-heading` a la izquierda (el kicker lleva `line-height` 1 rem para clavar
  el alto del diseño) y, alineada por abajo, la barra `.calendar-toolbar` a 10 px: **Hoy · ‹ · Mes año · ›**. Los botones (`.calendar-btn`)
  miden 40 px, borde `--rm-line-strong`, radio `--rm-radius-btn`; «Hoy» con padding 0 14 px, `text-md` 600; las flechas son cuadradas.
  El mes va en serif `display-xs`, centrado en 12,5 rem fijos, con `aria-live="polite"`. Debajo, `.calendar-layout`: la tarjeta del mes
  ocupa el espacio libre y «Próximas fechas» (`.calendar-side`) mide 16,5 rem, con 24 px entre las dos, y no se estira. Por debajo de
  1200 px la lateral baja bajo el calendario a ancho completo (con menos, las siete columnas no caben).
  Tarjeta del mes (`.calendar-card`, `.data-card` sin padding): cabecera de 42 px con LUN…DOM en `text-xs` 600 mayúsculas, `ink-2`,
  `letter-spacing` 0,08em y 16 px a la izquierda; cada semana (`.calendar-week`) mide 140 px con borde superior `--rm-cal-line` (el
  primero hace de línea de la cabecera). Sale el número de semanas que pida el mes (4, 5 o 6). Cada semana son tres capas: las celdas
  (`.calendar-cell`, fondo `--rm-cal-weekend` el sábado y el domingo; el número va en una caja de 28 px a 8 px del borde, `text-sm` 500;
  hoy es un círculo `--rm-orange-strong` con el número blanco en 600; fuera del mes, `--rm-cal-out`), los eventos
  (`.calendar-events`, rejilla de 7 columnas y carriles de 24 px que empiezan a 41 px del borde de arriba) y, encima, las líneas
  verticales (`.calendar-lines`, 1 px `--rm-cal-line`), que **cruzan las barras**: así la barra se ve continua por debajo y la línea por
  encima, como en el diseño. Una campaña es un `.calendar-bar` de 24 px: fondo `--rm-event`, texto `--rm-event-ink` en `text-xs` 500 con 8 px de
  padding, el nombre una vez por semana al principio del tramo y **cortado con «…» al ancho de un solo día** aunque la barra siga. Solo se redondea
  (`--rm-radius-xs`) y se separa 6 px del borde donde la campaña empieza o termina de verdad (`.starts` / `.ends`); si sigue en la semana
  siguiente, la barra llega al borde de la tarjeta. La parte que cae fuera del mes se pinta con `--rm-cal-event-out` y su texto con
  `--rm-cal-event-ink-out` (un degradado duro por tramo, con las variables `--before`, `--after` y `--span`). Al pasar el cursor, `--rm-event-hover`.
  Un cambio de temporada (`.calendar-season`) no es una barra: punto de 6 px y «Empieza X» / «Termina X» en `text-2xs` 500 con `--rm-nav`
  (fuera del mes, `--rm-cal-out`), una celda de ancho, **cortado sin puntos suspensivos** (así sale en el diseño). Las campañas ocupan los
  carriles de arriba y los cambios de temporada rellenan los huecos. Todo lo que se pulsa es un `<button>` que llama a `openItem`, con foco
  `--rm-orange-strong` dentro del elemento. **Si no caben** (más de 4 carriles) se enseñan 3 y el cuarto lleva «+N más» por día
  (`.calendar-more`, `text-xs` 600, `ink-2`), que abre `.calendar-pop`: tarjeta de 15 rem con el día en `.panel-label` y un botón por evento;
  se cierra con Escape (el foco vuelve a «+N más»), con un clic fuera o al cambiar de mes.
  «Próximas fechas» (`.calendar-side`, padding 22 px): título `.panel-card-title` y 5 filas `.calendar-next` (botón, padding 16 px, borde superior
  `--rm-line-soft` también en la primera, radio `sm`): ficha `.calendar-chip` de 46 px (borde `--rm-line`, radio `sm`, día en `text-lg` 700 y mes
  en `text-2xs` 600 mayúsculas `ink-3`; la primera, `--rm-orange-tint` sin borde y texto `--rm-orange-ink`), a 12 px el nombre en `text-md` 500
  (hasta dos líneas) y «en 14 días» / «mañana» / «hoy» en `text-sm` `ink-2`. Regla: de cada campaña futura, su inicio; de la que está en curso, su
  final («Termina …»); de las temporadas, inicio y final. Debajo, una línea `--rm-line-soft` y la leyenda (`text-xs-plus`, `ink-2`): muestra de
  barra de 22 × 12 px en `--rm-event`, punto `--rm-nav` y «Pulsa una campaña para ver sus datos.».
  Móvil (<992 px): encabezado con las reglas móviles de `.panel-heading` y debajo **‹ · Mes año · › · Hoy** con botones de 44 px y el mes
  en el espacio libre. Tarjeta compacta (`.calendar-compact`, padding 12 × 5 px, radio `lg`): iniciales L M X J V S D en `text-xs` `ink-3`,
  semanas de 56 px, números de 32 px centrados en `text-md-plus` 500 (hoy, círculo naranja con el número blanco en 600), sin líneas, sin fondo de
  fin de semana y sin texto. La campaña es una barra de 5 px bajo el número (`--rm-cal-bar`, más clara fuera del mes con `--rm-cal-bar-out`;
  redondeada solo en el inicio y el final reales) y el cambio de temporada, un punto de 5 px `--rm-nav` más abajo. Pulsar un día no hace nada.
  Debajo, «En septiembre» (`.calendar-month-card`: título en minúscula, una fila por evento con barra de 14 × 6 px o punto de 10 px,
  nombre en `text-lg` 600 y «Campaña · 15 sep – 12 oct» / «Temporada · 1 sep» en `text-sm` `ink-2`; sin eventos, «No hay campañas ni cambios de
  temporada este mes.» en `.panel-muted`). Después el título «Próximas fechas» **fuera** de la tarjeta (`text-md` 600, 4 px de sangría) y una
  `.m-list` con las mismas 5 fechas (filas de 64 px, ficha de 44 px, nombre en una línea con «…», sin abreviar los nombres de temporada) y, por
  último, la leyenda en una fila (sin la frase «Pulsa…»).
  Estados: cargando, la rejilla se pinta sin eventos y «Próximas fechas» y «En <mes>» dibujan `.panel-skeleton`; con error, `CardError` en esas dos
  tarjetas (reintenta la petición que falló); sin fechas, «No hay fechas próximas.» en `.panel-muted`.
- **Campañas y temporadas** (`.planning-page`, 24 px entre bloques; en móvil 14 px y margen de −15 px arriba y −8 px abajo sobre `.app-main`).
  Una sola ruta, `/planificacion/campanas` o `/planificacion/temporadas`; las rutas viejas de «Tipos de…» redirigen a la pestaña que les toca.
  Cada **fila es un tipo** (`period_types`) y al desplegarla salen sus **ediciones** (`periods`); el navegador las agrupa por `period_type_id`
  con `/campaign_types` + `/campaigns` (o los de temporadas), sin endpoint nuevo. La lógica (orden por día del año, estado, «Última vez»,
  recuentos, textos de aviso) está en `utils/planning.js` con tests y los componentes solo pintan (`PlanningTable`, `PlanningCards`).
  Encabezado: kicker «Planificación del año» (con `line-height` 1 rem, como en el Calendario) y titular. **Pestañas** (`.planning-tabs`,
  `role="tablist"`): «Campañas» y «Temporadas» a 32 px, `text-md-plus`, 42 px de alto, activa en `ink` 600 con raya de 2 px `--rm-orange`, inactiva
  `ink-2` 500; la fila lleva una línea de 1 px `--rm-tabs-line` debajo, y la tarjeta queda 20 px más abajo. Cada pestaña lleva el **número de
  tipos** en `.planning-count` (pastilla de 16 px, `text-2xs` 600: `--rm-segs-bg` / `--rm-ink-2` inactiva, `--rm-orange-tint` / `--rm-orange-ink`
  activa); no se enseña hasta tener el dato y cuenta también los tipos que no se repiten.
  Tarjeta (`.planning-card`, `.data-card` con 14 px de padding abajo). **Barra superior** (`.planning-bar`, padding 20 × 24 px): el texto de
  introducción en `text-md` `ink-2` (máx. 32,5 rem, dos líneas) a la izquierda y, a 10 px, «Generar años pendientes» (`.panel-btn`, 42 px, `bi-arrow-clockwise`;
  mientras trabaja, desactivado y con `.spinner-border-sm` naranja) y «Nueva campaña / temporada» (`.btn-brand` a 42 px, radio `--rm-radius-btn`, `text-md`,
  `bi-plus-lg`; crea un tipo). El resultado de generar sale debajo del texto en `.panel-note` con `role="status"` («Se han creado 2 ediciones.»,
  «Se ha creado 1 edición.», «Ya estaba todo al día.») y se quita a los 6 s; nada de `alert()`.
  **Tabla** (`.planning-table`, dentro de `.sales-scroll`; no baja de 58 rem y por debajo se desplaza dentro de su tarjeta): rejilla
  `14px 350fr 240fr 190fr 133fr 70px` con 16 px entre columnas y padding 0 24 px (flecha · Nombre · Estado · Última vez · Ediciones · Acciones).
  Cabecera de 44 px en `--rm-cream-light`, `text-xs-plus` 600 `ink-2`, sin mayúsculas ni orden; «Acciones» a la derecha. **Fila de tipo** (`.planning-type`,
  borde superior `--rm-line-soft`; `.planning-row` de 68 px): flecha `bi-chevron-right` `ink-2` (desplegada, `bi-chevron-down` en `--rm-orange`),
  nombre en `text-lg` 500 y debajo el rango «7 ene → 28 feb» en `text-xs-plus` `ink-2`; **estado** en `.planning-pill` de 26 px (`text-xs-plus` 600:
  `--rm-tint` / `--rm-nav` para «Empieza en N días», «Empieza mañana», «Empieza hoy» y «Terminada»; la de «En curso · quedan N días» usa los colores
  y el punto de `.campaign-pill` / `.campaign-dot`); **última vez**: el beneficio (no el balance) de la última edición ya terminada, redondeado y con signo en 600
  (`+6.215 €`, `--rm-positive`; con pérdidas, «−» y `--rm-negative`) y «de beneficio en 2026» (o «2025-26» si cruza de año) debajo; sin ediciones terminadas,
  «—» y «sin ediciones terminadas» (en móvil, con mayúscula: «Sin ediciones terminadas»); **ediciones**: «7 campañas» (singular con 1) en `text-md` `ink-2`, cuenta todas las guardadas; **acciones**: lápiz y papelera
  (`.planning-icon-btn`, 32 px, sin borde, `ink-2`, `--rm-orange-strong` al pasar) que editan o eliminan el **tipo**. El estado sale de las ediciones guardadas más
  las que saldrían de las fechas del tipo para los años que aún no existen (así no depende de «Generar años pendientes»): una edición está en curso desde
  el día siguiente a su inicio hasta su fin y el día que empieza dice «Empieza hoy». Un tipo que no se repite y ya pasó queda «Terminada». El orden es el del
  día del año en que empieza el tipo (enero primero), no el de hoy. Pulsar la fila (salvo las acciones) la despliega; el botón que lleva el nombre
  (`.planning-toggle`) tiene `aria-expanded` y `aria-controls`. **Solo hay una fila abierta a la vez**, todas plegadas al entrar.
  **Ediciones desplegadas** (`.planning-open`, la fila se pone en `--rm-row-open`): caja `.planning-editions` en `--rm-cream-light` con borde `--rm-line-box` y radio
  `--rm-radius`, que empieza en la columna Nombre (54 px) y acaba a 24 px del borde, pegada a la fila y a la siguiente. Cabecera de 39 px (`text-xs` 600 `ink-2`) y
  filas de 47 px separadas por `--rm-line-box`, en `text-sm-plus`; rejilla `280fr 252fr 118px 118px 128px 44px`: Edición (500) · Fechas («7 ene – 28 feb 2026», `ink-2`) ·
  Gastos · Beneficio · Balance (a la derecha, cifras tabulares, balance en 600 con signo y `--rm-positive` / `--rm-negative`) · lápiz que edita **esa edición**
  (no hay papelera por edición). Un tipo sin ediciones dice «Sin ediciones. Pulsa «Generar años pendientes» para crearlas.» en `.panel-muted`.
  **Diálogos**: `ModalComponent` elige entre `TypeDialog` (tipos) y `EditionDialog` (ediciones), que comparten `DialogShell` (formulario, modal o hoja móvil, aviso de error) y `DialogField`. Para el tipo manda el campo `first_year` («Año de inicio»), que es la columna que existe;
  en una edición el nombre y el beneficio salen de solo lectura (el nombre se calcula y el beneficio viene de las ventas). Eliminar un tipo pregunta con
  `window.confirm` y avisa de cuántas ediciones se borran con él (la clave foránea es `ON DELETE CASCADE`).
  **Desde el Calendario**: `openItem` guarda la edición en `temporalItem`; al llegar se abre la pestaña, se despliega su tipo, se baja hasta la edición
  (`scrollIntoView`, sin animación con `prefers-reduced-motion`) y se marca 2,5 s con `--rm-orange-tint-soft`; después se borra `temporalItem`.
  **Móvil** (<992 px): las pestañas son un control segmentado (`.planning-segs` sobre `.panel-segs`, padding 3 px, botones de 44 px en `text-lg`) con el mismo
  recuento; debajo el texto de introducción en `text-sm-plus` `ink-2` **fuera** de cualquier tarjeta y «Nueva campaña» a ancho completo (`.btn-brand`, 50 px).
  Cada tipo es su tarjeta (`.planning-m-card`, radio `lg`, `--rm-shadow`, 12 px entre tarjetas; abierta, borde `--rm-orange-line-soft`). La cabecera es un botón
  (`.planning-m-head`, padding 15 × 16 px): nombre en `text-lg` 600, «7 ene → 28 feb · 7 campañas» en `text-sm` `ink-2`, y en una fila que se parte
  (`flex-wrap`) la pastilla (24 px, `text-xs`) y «Última: +6.215 € en 2026» en `text-sm`; a la derecha, `bi-chevron-right` / `bi-chevron-down` naranja centrada en vertical.
  Desplegada: cada edición en un bloque con línea `--rm-line-box` (nombre en `text-md` 600 con el lápiz de 44 px a la derecha, fechas en `text-sm` `ink-2` y tres columnas
  Gastos · Beneficio · Balance con la etiqueta en `text-xs` y el valor en `text-sm`) y, al final, «Editar» y «Eliminar» (`.planning-m-action`, 44 px, con borde) que actúan
  sobre el **tipo**. Como en el diseño, «Generar años pendientes» no sale arriba; por decisión añadida, va al final de la lista como `.m-btn` a ancho completo.
  **Repetición, saltos y edición** (el histórico no se reescribe): el diálogo del tipo lleva la casilla «Se repite cada año» (`repeats`; sin marcar solo existe la edición del año de inicio, p. ej. «50 aniversario») y, si se repite, «Último año (opcional)» (`last_year`; el sync no crea años posteriores). Una edición se puede **saltar** (`skipped`, botón `bi-slash-circle`; «Recuperar» con `bi-arrow-counterclockwise`): sale en la lista de ediciones en `--rm-ink-3` con «· saltada», no cuenta en el recuento ni en «Última vez», el sync no la recrea y el resto de pantallas no la reciben (el servidor la oculta salvo con `include_skipped=1`, que solo pide Planificación). Editar un tipo reescribe únicamente las ediciones que aún no han empezado; una edición que ya empezó tiene las fechas de solo lectura (con la nota que lo explica) y solo admite corregir los gastos, y el botón de saltar no sale. Un tipo con ediciones empezadas no se puede eliminar (409): se le pone un «último año», y el aviso dice ««<nombre>» ya tiene ediciones empezadas y no se puede eliminar. Edítala y ponle un «último año» para que deje de repetirse.». El 29 de febrero se recorta al 28 en los años que no son bisiestos; un día que no existe en ningún año (31 abr) se rechaza al guardar el tipo.
  **Estados**: cargando, la cabecera de la tabla se queda y el cuerpo dibuja filas de `.panel-skeleton` (en móvil, tarjetas); las pastillas del recuento no
  salen hasta tener el dato. Error: `CardError` («Reintentar» repite la petición que falló). Vacío: «Todavía no hay campañas.» / «Todavía no hay temporadas.» centrado en `.sales-state`.
- **Diálogo de crear / editar** (`ModalComponent` → `TypeDialog` / `EditionDialog` sobre `DialogShell`, `.rm-dialog`; tipos y ediciones de Campañas y temporadas): tarjeta en `--rm-cream` (como el fondo de la app; los campos quedan blancos) de radio
  `--rm-radius-dialog` (20 px, token nuevo), borde `--rm-line`, `--rm-shadow-raised` y fondo `--rm-backdrop` (token nuevo, marrón, no negro).
  Cabecera con el título en serif `display-xs` y un `.panel-icon-btn` «Cerrar» (`bi-x-lg`); sin barra de color. Cuerpo con padding 16 × 28 px
  y rejilla de 2 columnas a 14 px (`.dialog-grid`): Nombre, Año de inicio, «Se repite cada año» y «Último año» a ancho completo, el resto (mes y día de inicio y de fin) a media columna, en parejas. Cada campo
  (`.dialog-field`) es la etiqueta `.sales-panel-label` y un `.panel-field.is-plain`; Mes y Día son `FieldDropdown` (sin envoltorio: el propio botón es el campo; `DialogField bare`) conectados a Formik con `useField`; elegir mes vacía el día y la validación Yup en español no cambia; los de solo
  lectura (nombre y beneficio de una edición, y todo en «Visualizar») van en `--rm-surface-soft` y `ink-2`. Errores de validación en
  `.panel-note.text-negative` bajo el campo. Pie sin borde con «Cancelar» (`.panel-ghost`) y «Crear» / «Guardar» (`.panel-primary`, desactivado
  mientras guarda). Si falla el guardado el diálogo se queda abierto con el aviso en `role="alert"`; ya no hay `alert()`. Todos los diálogos (crear / editar y confirmar) y la hoja móvil se nombran con su título (`aria-labelledby`), devuelven el foco al botón que los abrió al cerrarse (`useRestoreFocus`) y, en el de confirmar, el foco inicial está en «Cancelar». En móvil es la misma
  `BottomSheet` con campos `.is-large`.
- **Campañas y temporadas, paginación**: la lista enseña 10 tipos por página (`PAGE_SIZE` en `Planning.jsx`) con el `Pagination` de siempre
  («Mostrando 1–10 de 23 campañas»), dentro de la tarjeta en escritorio (con extremos) y en una `.planning-m-card` bajo las tarjetas en
  móvil (sin extremos). Con 10 o menos no sale. Cambiar de página pliega la fila abierta, cambiar de pestaña vuelve a la 1 y llegar desde el
  Calendario salta a la página del tipo. No es un tope: puede haber más de 10, solo se reparten.
- **Confirmar eliminación** (`ConfirmDialog`, `.rm-dialog.is-confirm`): sustituye a `window.confirm` al eliminar un tipo de campaña o temporada.
  Mismo diálogo que el de crear / editar (crema, radio 20 px, título en serif «Eliminar campaña» / «Eliminar temporada») pero de 28 rem, sin
  botón de cierre y con el texto de `deleteMessage` (que avisa de las ediciones que se borran con él) en `text-base`, `ink-2`. Pie con «Cancelar»
  y «Eliminar» (`.is-danger`: `--rm-negative`, el único botón relleno que no es naranja, porque la acción no se puede deshacer); se
  desactivan mientras borra. En móvil, la misma `BottomSheet` con los botones en el pie. Si falla, el aviso sale en la página como antes.
- **Paginación** (`.data-foot`, común a Ventas, Clientes, Comparativa, Gastos y Campañas y temporadas; `paginate(rows, page, size)` trocea las filas y recorta la página si se pasa del final): pie con padding 14 × 24 px, borde superior
  `--rm-line-soft`, `text-sm-plus` y `ink-2`. A la izquierda «Mostrando 1–12 de 2.165 líneas», con separador de miles en todos
  los números. A la derecha, a 8 px: primera · anterior · «Página **1** de 181» (el número actual en `ink`, 600) · siguiente · última.
  Los botones (`.data-page`) son de 36 × 36 px (44 × 44 en móvil), radio `sm`, borde `--rm-line-strong`, con `bi-chevron-double-left/right` en los
  extremos; desactivados, el icono pasa a `--rm-icon-disabled`. En la primera página, primera y anterior están desactivadas; en la
  última, siguiente y última. Los extremos solo salen en escritorio (`edges`). Ventas y Clientes paginan de 12 en 12; el resto, de 10 en 10.
- **Enlace de tarjeta** (`.panel-link`): «Ver todas» y similares, `text-sm` 600 en `--rm-orange-strong`, con
  `bi-chevron-right` detrás; al pasar el cursor, `--rm-orange-ink`.
- **Campañas en Inicio** (`Campaigns`, 11/11/2026): una sola lista de **4** campañas por fecha, con la ficha de fecha `.panel-date-chip`, el nombre
  y una línea `.panel-muted`. Si hay una en curso va la primera y lleva a la derecha la pastilla `.campaign-pill` «En curso» (con `.campaign-dot`) en vez de
  «en N días», y debajo «Quedan N días · +X € de beneficio hasta hoy» (esa línea se parte en dos, no se corta con «…»); las demás, «La última vez: +X € de beneficio» (o «Primera edición») y «en N días» /
  «mañana» / «empieza hoy». Sin campaña en curso no se dice nada de ella: solo las 4 próximas. Con filtro de sección y una en curso, una nota dice que su
  beneficio es el de esa sección. Las ediciones del año que viene existen siempre (el servidor las crea al arrancar y cada día, `syncAllKinds`), así que
  en diciembre también salen las de enero. La caja `.campaign-current` de abajo ya no se usa en Inicio.
- **Campaña en curso** (`.campaign-current`): caja `--rm-surface-soft` con borde `--rm-line-soft` y radio `--rm-radius`,
  dentro: pastilla `.campaign-pill` («En curso», con `.campaign-dot` naranja), nombre `.campaign-name` (`text-icon`, 600),
  fechas y día en `.panel-muted`, barra `.panel-track.is-thin` y los tres datos Gastos / Beneficio / Balance.
  El balance lleva signo y color: `.text-positive` o `.text-negative`. Con un filtro de sección activo, debajo
  va la nota de que las cifras son de esa sección y que los gastos se reparten según lo que vendió: el gasto de
  una campaña no es de Mujer ni de Hombre, así que se prorratea y hay que decirlo.
- **Botón de icono** (`.panel-icon-btn`): cuadrado de 2,75 rem (44 px, objetivo táctil mínimo), borde `--rm-line`,
  radio `sm`; para acciones sin texto como «Actualizar los datos» en el encabezado. Al pasar el cursor pasa a
  `--rm-orange-strong`.
- **Modo privacidad de Inicio** (17/11/2026; `PrivacyToggle`, `PrivateData`, `Private`, `usePrivacyMode`): al entrar en Inicio **solo los importes en euros y los recuentos** (ventas, prendas, tickets, unidades, devoluciones) están **difuminados**; se leen con normalidad los títulos, nombres de marca, campañas y etiquetas, **los porcentajes** (cuota de sección, progreso, % de marca, margen, pastillas `.delta-pill`), **los meses y fechas** y **los números de los ejes de las gráficas**. Cada cifra va envuelta en `<Private>` (`.private-num`) y la zona `.privacy-zone` lleva `.is-hidden` mientras está oculta; en una frase mezclada se envuelve solo el número («<Private>1</Private> devuelta · <Private>40,00 €</Private>»; `returnsParts` en `utils/margin.js` da las piezas) y el beneficio de Inicio también va en `<Private>`. `.is-hidden` aplica `filter: blur(var(--rm-privacy-blur))` (token nuevo de 14 px) y `user-select: none` solo a `.private-num`, y desactiva el cursor sobre las barras y las gráficas (`pointer-events: none`) y oculta los `.panel-tooltip`, para que no salgan importes flotantes. Lo que no se ve pero se lee tampoco dice cifras: con la zona oculta, el `aria-label` de cada columna de «Ventas de esta semana» pasa a «vie 27: datos ocultos» (`usePrivacyHidden`, un contexto que da `PrivateData`). Un aviso `visually-hidden` con `role="status"` dice «Datos ocultos…». El botón `.panel-btn.privacy-btn` (44 px, `bi-eye` «Mostrar datos» / `bi-eye-slash` «Ocultar datos») está en `.panel-head-tools`, junto a «Actualizar los datos» y el filtro de sección, y ocupa su fila en móvil: por debajo de 992 px `.panel-head-tools` se parte (`flex-wrap`), el botón se estira junto a «Actualizar los datos» sin partir el texto y el filtro de sección baja a una fila propia. `aria-pressed` = datos a la vista y nombre accesible fijo «Mostrar datos». El estado es solo `useState` (sin localStorage): al volver a Inicio vuelve a estar oculto. Transición de `filter` de 0,2 s, sin ella con `prefers-reduced-motion`. Foco con `--rm-focus-ring`.
- **Marca más vendida, sin ventas** (Inicio, `TopBrands`, 17/11/2026): «Todavía no hay ventas en este periodo.» usa el patrón de estados vacíos, `.sales-state` con `.sales-state-text` (centrado en horizontal y vertical, `text-md`, `ink-2`) y `flex-grow-1` para ocupar el alto de la tarjeta. Antes era un `.panel-muted` pegado a la izquierda.
- **Cobros: cifras en Inicio** (F9, implementado el 10/11/2026 en `CashFigures`, una tarjeta «Cobros» a ancho completo bajo Marca más vendida y Campañas, con la nota del periodo de Marca más vendida, que es el «periodo elegido»): dos cifras nuevas en el mismo estilo de KPI que
  las demás (`.panel-label` + `.panel-stat`): **Cobrado** (el **neto**: dinero que entró en el periodo elegido menos lo devuelto, que es la caja que
  apunta la tienda; nota «En el periodo elegido, menos lo devuelto») y **Pendiente de cobro** (lo que se debe **a día de hoy**, sin lo perdido; no depende
  del periodo; nota `.panel-muted` «a día de hoy»). Bajo Pendiente, `.panel-link` «Ver pendientes» a `/cobros`. Con el filtro
  Mujer / Hombre / Unisex activo las dos se quedan sin filtrar y una nota lo dice (un pago no se reparte por sección). Sin desglose por forma de
  pago en Inicio. Mientras carga, `.panel-skeleton.is-stat`; un error es el `CardError` de la tarjeta; nunca un 0 inventado.
- **Cobros, página** (`/cobros`; escritorio: grupo «Análisis» tras Ventas, icono `bi-cash-coin`;
  móvil: dentro de «Más», las pestañas de abajo no cambian; `.cash-page`, 24 px entre bloques, 14 px en móvil con el mismo margen negativo que Clientes). Cabecera
  `.panel-heading` y, a la derecha, el campo Periodo de Gastos (`FieldDropdown` con las mismas opciones y la fila extra de campaña, temporada o fechas).
  **Bloque «Cobrado»**: una `PanelCard` con **Neto en caja** (cobrado − devuelto, nota «Cobrado menos devuelto») y el reparto de lo cobrado por forma (Efectivo,
  Tarjeta, Bizum, **Cheques**; «Otros» solo si alguna forma de dinero no tiene apartado) en la rejilla de KPI de `.clients-anon`; debajo, en `.panel-note`,
  «Vendido · Cobrado · Devuelto · Diferencia», y la tabla **día a día** (7 filas con el `Pagination` de Gastos): Día · Vendido · Cobrado · Devuelto · **Neto** (600) ·
  Diferencia · Efectivo · Tarjeta · Bizum · Cheques (`.cash-table` de 66 rem como mínimo, para que quepa entera a 1440 px; por debajo se desplaza dentro de su tarjeta; la paginación va en `.cash-days-foot`, sin padding lateral, alineada con la tabla). El **neto** es la cifra que se compara
  con la caja de la tienda (11/11/2026: cuadró al céntimo del 2 al 5 de noviembre). Diferencia = **neto − vendido**: una devolución baja a la vez las ventas y la
  caja, así que no es diferencia; lo que queda son pagos a cuenta y cobros de otros días. Lleva signo y `--rm-positive` / `--rm-negative`, no solo color. Cifras
  tabulares a la derecha, estados como en Gastos. **Qué es dinero** (decisión de la tienda, 11/11/2026): Cobrado cuenta las formas 0, 1, 3, 4, 10 y 105 (contado,
  tarjeta, a cuenta, resto contado, «COMPENSADO» y Bizum); «COMPENSADO» es el pago con un **cheque de campaña**, un ingreso aunque llegue al banco días después,
  y va en «Cheques». Devuelto, la 102 y la 106 (y un Bizum negativo). Los vales de la tienda (2, 101) **no** son dinero y salen en una línea `.panel-muted` «Vales
  de la tienda: X €» bajo la tabla. La clasificación vive en **una sola constante del backend** (`utils/cashRules.js`).
- **Cobros, pendientes de cobro** (misma página, bajo «Cobrado»; en móvil, tras el bloque anterior): tarjeta `.data-card` con el título «Pendientes de cobro» y el total.
  **Lo de hace más de dos años se da por perdido** (decisión de la tienda, 11/11/2026; corte = el mismo día de hace dos años, se mueve solo): no suma en el total
  (tampoco en Inicio) y no sale en la lista; la nota `.panel-muted` lo dice: «Sin contar X € de N tickets de hace más de dos años, que se dan por perdidos». El
  interruptor «Ver también los perdidos» (`.panel-btn`) los añade a la lista con la etiqueta `.cash-lost` «Perdido» (pastilla `--rm-tint` / `--rm-nav`, `text-xs` 600)
  junto a los días; el total no cambia. **Por persona** (`.cash-clients`, entre el total y la tabla, título `.panel-label`): una fila `.cash-client` por clienta con
  lo que debe (nombre en 500 con «…» · «N tickets» en `text-sm` `ink-2` · importe en 600 a la derecha), de más a menos, y las ventas sin clienta registrada juntas al
  final como «Sin registrar» (`ink-2`); solo lo no perdido, así que la suma es el total. Bajo el nombre, «desde el 01/09/2026» (la venta más antigua que
  debe, `.cash-client-since`, `text-xs-plus` `ink-2`). Con «Ver también los perdidos» entran también los perdidos y la línea añade «· 300,00 € perdido».
  Se pagina de 8 en 8 (`Pagination` sin extremos, «personas») y se puede ocultar con el botón «Ocultar «Por persona»» / «Ver «Por persona»» de la barra de
  filtros (`.panel-btn` con `aria-pressed`; `.m-btn` en móvil), porque los filtros afectan a las dos listas. En móvil, el número de tickets baja bajo el nombre. Tabla: Fecha · N.º de
  ticket · Clienta (el nombre si está registrada, «Anónima» si no; nunca teléfono, NIF ni email) · Total · Cobrado · Pendiente · Días desde la venta, del más antiguo
  al más reciente, con la paginación de 12 de Ventas. **Pulsar una fila la despliega** («Detalle del ticket N») y enseña, en una caja como la de ediciones de
  Planificación (`.planning-editions`), **las prendas** (`.cash-garment`: «Abrigo · T. M · Marino · 2 uds.» con «…» e importe; solo las líneas de prenda, sin
  descuentos ni cobros) y debajo los pagos de ese ticket (fecha · forma · importe): una fila abierta a la vez, botón con `aria-expanded` y `aria-controls`. En móvil, lista con `.m-list` y «Ver más» de 12 en 12 (`ShowMoreButton`); el desplegable de pagos es el mismo bloque bajo la fila.
  Sin pendientes: «No hay nada pendiente de cobro.» en `.sales-state`. Solo lectura: la app no edita nada.
- **Cobros, detalles de la implementación** (`pages/cash/`, lógica en `utils/cash.js`): el periodo usa las mismas opciones que Gastos; «Todo, desde que hay datos» pide `from=2000-01-01` hasta hoy porque `/cash` siempre lleva `from` y `to`. En móvil la tabla día a día pasa a lista `.cash-item` (día, «Vendido · Cobrado», formas de pago y la diferencia a la derecha) y el reparto por forma va en dos columnas (`.cash-kpis`). Las formas de pago de un ticket pendiente se traducen con `methodLabel` (acepta el código o un texto). «Ver también los perdidos» es un `.panel-btn` con `aria-pressed` (y `.is-open` + check cuando está activo); el total es siempre `total` (sin lo perdido) y la nota usa `lostTotal` y `lostCount`. Estados: cargando con siluetas (`.cash-skeleton-row`), `CardError` por bloque, vacío «No hay ventas ni cobros en este periodo.» y «No hay nada pendiente de cobro.».
- **Carga** (`.panel-skeleton`): siluetas grises (`--rm-line-soft`) que laten 1,4 s; cada tarjeta dibuja la suya con
  la forma de su contenido (`is-hero`, `is-stat`, `is-bars`, `is-chart`, `is-box` y los anchos `w-25`/`w-50`/`w-75`
  de Bootstrap). Nunca enseñar ceros mientras se carga: un cero es un dato y se lee como tal.
- **Error de carga**: dentro de la tarjeta afectada, «No se han podido cargar estos datos.» en `.panel-note` y un
  `.btn-brand-outline` «Reintentar». Falla solo la tarjeta que falla; las demás siguen con sus datos.
- **Modo demo** (solo en esta versión pública): en el login, bajo «Entrar», un separador «o» y el botón secundario
  `.btn-brand-outline` «Entrar en modo demo» (`bi-play`) con la nota «Explora la aplicación con datos de ejemplo. No necesitas cuenta.»
  en `small` `text-body-secondary`. Con la sesión de la demo, el bloque de sesión de la barra lateral dice «Modo demo» / «Datos de
  ejemplo» (en «Más», «Estás viendo datos de ejemplo»). Guardar algo responde 403 y el diálogo enseña `DEMO_MESSAGE` (`utils/errors.js`):
  «El modo demo es de solo lectura: puedes mirarlo todo, pero no guardar cambios.».
- **Iconos**: Bootstrap Icons, tamaño `--rm-text-icon`.

## Responsive

Puntos de corte de Bootstrap: 576 · 768 · 992 · 1200 px. Diseñar primero para escritorio (uso en tienda/oficina)
y comprobar siempre en móvil (375 px): sin scroll horizontal, objetivos táctiles ≥ 44 px (botones, enlaces, controles segmentados, avatar, paginación). Única excepción: las siete barras de «Ventas de esta semana» de Inicio, de 32–42 px de ancho porque no caben siete de 44 px en la tarjeta; miden 102 px de alto y tienen etiqueta y tooltip. Sin diseño de tablet: la regla va por debajo de 992 px (`@media` al final de `App.css`).

**El corte entre los dos diseños del prototipo es 992 px**, y es el único: por debajo manda el diseño de móvil
(390 px del prototipo), de ahí para arriba el de escritorio (1440 px). No hay diseño de tablet, así que entre
992 y 1199 px se usa el de escritorio reflujado: barra lateral de 15.5rem y las rejillas de contenido (`col-xl-*`)
apiladas a ancho completo. El corte vive en cinco sitios y se mueven juntos: `useIsMobile` (991),
`flex-lg-row` en `Layout.jsx` y los tres `@media` de `App.css` (991.98 / 992).

## Movimiento

- Transiciones de 0.2s `ease` para color/fondo/borde; entradas con `cubic-bezier(0.2, 0.7, 0.2, 1)`.
- Respetar siempre `prefers-reduced-motion: reduce` (desactivar animaciones).

## Accesibilidad

- Contraste mínimo AA (4.5:1 texto normal). `ink-3` solo sobre superficie blanca (5.1:1); sobre `--rm-cream` no llega (4.1:1), usar `ink-2`. Nunca para datos clave.
- Foco visible en todo lo interactivo; no quitar `outline` sin sustituirlo.
- No comunicar positivo/negativo solo con color: añadir signo (+/−) o icono.
