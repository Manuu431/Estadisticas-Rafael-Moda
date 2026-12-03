# Despliegue: lo que hay que configurar a mano

## Límite de intentos del login (regla del Firewall de Vercel)

`POST /api/users` es el login y no limita intentos. Un límite dentro de Express (`express-rate-limit`) no sirve en Vercel: cada petición puede caer en una instancia distinta y el contador en memoria no se comparte. Se limita antes de que la petición llegue a la función, con una regla del Firewall.

1. En Vercel, abre el proyecto **backend** y entra en **Firewall → Custom Rules → New Rule**.
2. Condición: **Request Path** *equals* `/api/users` **y** **Method** *equals* `POST`.
3. Acción: **Rate Limit**, ventana fija de 1 minuto, **5 peticiones** por **IP**. Al superarlo, **Deny** (403) durante 1 minuto.
4. Publica la regla (**Review Changes → Publish**).
5. Comprobación: enviar 6 `POST /api/users` seguidos con una contraseña mala; el sexto debe responder 403 sin llegar a la función.

Mientras no exista la regla, no hay protección contra fuerza bruta en producción.

Además, en producción el admin no debe usar el hash del seed: el correo y el hash de `db/generate_seed.js` están en el repositorio. Crea el admin con un hash nuevo (`npm run hash -- <contraseña larga>`) y no cargues el usuario del seed.

## La demo y la base de datos de producción

La base de datos de producción del portfolio contiene **solo datos inventados** (el seed y las filas que genera cada día `/api/internal/daily-demo-update`). No hay ventas, clientes ni gastos reales.

La demo y el admin comparten base de datos y firma de token (`JWT_SECRET`). Eso es aceptable mientras los datos sean ficticios. Si algún día se cargan datos reales, hay que separarlos antes: otra base de datos, o un `JWT_SECRET` distinto para el token de la demo.

El modo demo solo se activa con `DEMO_MODE=true` (el texto exacto). Ponlo únicamente en el entorno de Vercel que deba tenerlo; el `.env` local de desarrollo lo trae a `true` y no se copia a ciegas a producción. El token de la demo caduca a las 12 horas, igual que el del admin, y el servidor rechaza con él cualquier petición que no sea GET, HEAD u OPTIONS.

## Paso a producción del esquema de la tienda (recargar la base de Aiven)

El esquema actual (`backend-node/db/schema.sql`, el mismo que usa la versión de la tienda) **no es compatible** con la
base que hay ahora en Aiven: cambian `tickets`, `sale_lines`, `products`, `families` y `clients`, y aparece `payments`.
No hay migración: se recarga la base entera con el esquema y los datos de ejemplo. Se puede hacer porque en producción
**todo es inventado** (el seed y lo que ha ido añadiendo la tarea diaria); no se pierde nada real.

Estos pasos los hace Manuel a mano, en este orden y el mismo día. Entre el paso 3 y el 5 la demo da errores (la API vieja con la base nueva, o al revés): mejor hacerlos seguidos.

1. **Parar el Cron.** En Vercel, proyecto backend `estadisticas-rafael-moda` → **Settings → Cron Jobs → Disable Cron Jobs**.
   Así la tarea diaria no escribe con el esquema viejo a mitad del cambio.
2. **Generar el seed hasta hoy** en tu PC, en la rama que se va a desplegar:
   ```
   cd backend-node
   npm run seed
   ```
   Escribe `db/seed.sql` con ventas hasta la hora en que lo ejecutas y marca el día de hoy en `demo_update_days` (la tarea
   diaria no lo vuelve a generar). No hace falta subir ese `seed.sql` a Git si no quieres: basta con cargarlo.
3. **Cargar esquema y datos en Aiven.** Con el certificado de Aiven (`ca.pem`, el mismo que va en `DB_CA`) y los datos de
   conexión del servicio (*Overview → Connection information*):
   ```
   mysql --host=<host> --port=<puerto> --user=avnadmin -p --ssl-mode=VERIFY_CA --ssl-ca=ca.pem <base> < db/schema.sql
   mysql --host=<host> --port=<puerto> --user=avnadmin -p --ssl-mode=VERIFY_CA --ssl-ca=ca.pem <base> < db/seed.sql
   ```
   `schema.sql` borra y crea todas las tablas y la vista `v_sales` (todas tienen clave primaria, que Aiven exige con
   `sql_require_primary_key`). `seed.sql` vacía las tablas y las rellena.
4. **Cambiar el admin.** El seed trae el usuario `admin@gmail.com` con un hash que está en el repositorio. Bórralo y crea el
   tuyo con un hash nuevo (sección de arriba):
   ```
   npm run hash -- '<contraseña larga>'
   ```
   ```sql
   DELETE FROM users WHERE email = 'admin@gmail.com';
   INSERT INTO users (email, password) VALUES ('<tu correo>', '<hash>');
   ```
5. **Desplegar.** Une la rama en `master` y deja que Vercel despliegue los dos proyectos en Production. Antes, comprueba en
   **Settings → Environment Variables** del backend: `JWT_SECRET` (32 caracteres o más), `DEMO_MODE=true`, `CORS_ORIGIN`,
   los `DB_*` y `CRON_SECRET` (16 caracteres o más; con menos, la ruta de la tarea responde 401).
6. **Comprobar.** Entra en la demo con «Entrar en modo demo» y recorre Inicio, Ventas, Cobros y Clientes (la ficha de una
   cliente incluida). Prueba la ruta de la tarea con el secreto (no lo pegues en ningún log ni chat):
   ```
   curl -H "Authorization: Bearer <CRON_SECRET>" https://<dominio del backend>/api/internal/daily-demo-update
   ```
   Ese día responde `"alreadyProcessed": true` (el seed ya lo marcó), así que no escribe nada; sin el secreto, 401.
7. **Volver a activar el Cron** (**Settings → Cron Jobs → Enable Cron Jobs**). A la mañana siguiente, en los logs de la
   función, la respuesta debe decir `"alreadyProcessed": false` con los tickets, líneas, pagos y clientes nuevos del día.

Las migraciones de `db/migrations/` del esquema anterior se han quitado: con la recarga ya no hacen falta, y la de la vista
`v_sales` rompería la vista del esquema nuevo si se aplicara.

## Actualización diaria de la demo

La explica [actualizacion-diaria-datos-demo.md](actualizacion-diaria-datos-demo.md): qué genera cada día, cómo se esconden
las ventas cuya hora no ha llegado y qué hay que configurar en Vercel (`CRON_SECRET`).
