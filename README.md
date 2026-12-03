# Estadísticas — Rafael Moda

Panel de estadísticas para una tienda de ropa: ventas, cobros, gastos, clientes, comparativas entre periodos y planificación de campañas y temporadas. Empezó como proyecto final del ciclo de Desarrollo de Aplicaciones Web (DAW) y lo he rehecho entero para mi portfolio, con el negocio real de mi familia como punto de partida. Una versión privada de la misma aplicación funciona en la tienda con sus datos; esta es la pública, con los mismos cambios y datos inventados.

**Demo:** https://estadisticas-rafael-moda.vercel.app — pulsa «Entrar en modo demo». Todos los datos son inventados y la demo es de solo lectura.

## Capturas

![Inicio en escritorio](docs/capturas/inicio-escritorio.webp)

![Ventas en escritorio](docs/capturas/ventas-escritorio.webp)

![Comparativa en escritorio](docs/capturas/comparativa-escritorio.webp)

![Gastos en escritorio](docs/capturas/gastos-escritorio.webp)

![Cobros en escritorio](docs/capturas/cobros-escritorio.webp)

![Estadísticas de clientes en escritorio](docs/capturas/clientes-escritorio.webp)

<p>
  <img src="docs/capturas/inicio-movil.webp" alt="Inicio en móvil" width="280">
  <img src="docs/capturas/ventas-movil.webp" alt="Ventas en móvil" width="280">
</p>

## Qué hace

- **Inicio:** resumen de hoy, de la semana y del mes, con comparación con el año anterior, devoluciones, marca más vendida, campañas, lo cobrado y lo pendiente de cobro y gráfica del año acumulado. Filtros por sección (mujer, hombre, unisex) y por franja (mañana o tarde).
- **Modo privacidad:** Inicio abre con los importes difuminados y un botón los enseña; así se puede tener la pantalla abierta delante de la clientela sin enseñar las cifras.
- **Ventas:** tabla con búsqueda, periodo, marca, sección, familia, talla, color, precio, beneficio y franja. Paginada en el servidor. Cada línea con su color y talla; las devoluciones en negativo y las líneas sin coste marcadas como tales.
- **Margen con cobertura:** si parte de las prendas no tiene coste, el margen no se inventa: se dice sobre qué parte de las ventas está calculado, o que no hay datos suficientes.
- **Cobros:** lo cobrado cada día frente a lo vendido, por forma de pago (efectivo, tarjeta, Bizum…), con devoluciones y vales aparte, y los tickets pendientes de cobro con sus pagos (pagos a cuenta y resto otro día).
- **Clientes:** listado con compras y estado de cada cliente (habitual, en riesgo, perdida, nueva, ocasional, sin compras), «Se pierden» (las que hace tiempo que no vienen), estadísticas (cohortes por año, frecuencia, concentración, registradas frente a anónimas y clientas en campañas), zonas por población y código postal, y la ficha de cada cliente con sus tickets, prendas y pagos.
- **Comparativa:** dos periodos (fechas, campañas o temporadas) lado a lado, por días, semanas, meses o años y desglosados por marca, familia, sección, talla o color. También «Mañana y tarde» (solo de lunes a viernes, que es cuando abre por la tarde).
- **Gastos:** ingresos, coste de la mercancía y beneficio por día, semana, mes o año.
- **Calendario:** campañas y cambios de temporada en una rejilla mensual, hasta el año que viene.
- **Campañas y temporadas:** tipos y ediciones anuales, con generación automática de los años pendientes; una edición se puede saltar y un tipo puede dejar de repetirse.
- Diseño propio, adaptado a móvil (menos de 992 px) y a escritorio.

### Los datos de la demo

Los genera `backend-node/db/generate_seed.js` desde 2020 hasta hoy, todos inventados: unos 9.800 tickets, 486 clientes con su historia (llegan, vienen más o menos y a veces dejan de venir), pagos con varias formas, pagos a cuenta y pendientes, devoluciones, arreglos, ferias de stock en fin de semana y un horario de mañana y tarde. Cada mañana una tarea programada añade el día con las mismas reglas, y las ventas aparecen según pasa la hora ([docs/actualizacion-diaria-datos-demo.md](docs/actualizacion-diaria-datos-demo.md)).

## Tecnología

| Parte | Stack |
|---|---|
| Frontend | React 19, Vite, React Router, React Bootstrap y Bootstrap Icons, Recharts, Formik y Yup, Axios, date-fns |
| Frontend: tipografía | Figtree e Instrument Serif en local (`@fontsource`) |
| Backend | Node.js 24, Express 5, MySQL (`mysql2`), JWT, bcrypt |
| Pruebas y calidad | Vitest y Testing Library (frontend), `node:test` con pruebas de integración contra un MySQL de pruebas (backend), ESLint |
| Despliegue | Vercel (frontend y API, Cron para la actualización diaria de la demo y Firewall para limitar los intentos de login) y Aiven (MySQL) |

Las estadísticas no se calculan en el navegador: el frontend pide a la API agregados ya sumados (`/api/statistics/...`) y las fechas de los periodos se calculan en el cliente (`frontend-react/src/utils/dates.js`, con tests). El SQL solo suma.

## Estructura

```
frontend-react/   interfaz (React + Vite)
backend-node/     API REST (Express) y scripts de la base de datos
docs/             notas de despliegue y de la actualización diaria de la demo
DESIGN.md         sistema de diseño (tokens, componentes, responsive)
```

El sistema de diseño está documentado en [DESIGN.md](DESIGN.md): los colores, tamaños, radios y sombras viven como variables `--rm-*` en `frontend-react/src/App.css`.

## Ejecutarlo en local

Necesitas Node.js 24 y un MySQL 8.0.16 o superior.

1. **Base de datos.** Crea una base de datos vacía y carga el esquema y los datos de ejemplo:
   ```
   mysql -u root -p rafael_moda < backend-node/db/schema.sql
   mysql -u root -p rafael_moda < backend-node/db/seed.sql
   ```
2. **Backend.**
   ```
   cd backend-node
   cp .env.example .env
   npm install
   npm run dev
   ```
   Rellena en `.env` la contraseña de MySQL (`DB_PASSWORD`) y un `JWT_SECRET` de al menos 32 caracteres. Con `DEMO_MODE=true` aparece el acceso de solo lectura. La API escucha en el puerto 8000.
3. **Frontend.**
   ```
   cd frontend-react
   cp .env.example .env.local
   npm install
   npm run dev
   ```
   Abre http://localhost:5173.

Los datos de ejemplo se regeneran hasta hoy con `npm run seed` (en `backend-node`).

## Pruebas

```
cd frontend-react && npm test
cd backend-node && npm test
```

Las pruebas de integración del backend (`*.integration.test.js`) necesitan una base de datos vacía con el esquema cargado y
cuyo nombre acabe en `_test` (`DB_TEST_NAME` en `.env`). Cada prueba trabaja en una transacción y la deshace al final; sin
esa base de datos, o sin MySQL, se saltan.

Más ESLint en los dos proyectos con `npm run lint`.

## Seguridad

- Contraseñas con bcrypt y sesión con JWT (HS256) de 12 horas; al caducar, el navegador vuelve al login.
- Un correo que no existe tarda lo mismo en responder que una contraseña mala: el tiempo no dice qué cuentas existen.
- Todo el SQL lleva parámetros (`?`); lo que llega de la petición nunca se pega en la consulta.
- El modo demo solo permite GET, HEAD y OPTIONS.
- Las respuestas no llevan datos de contacto de clientes (la base ni siquiera guarda teléfono, NIF ni correo).
- La tarea diaria solo se puede lanzar con el secreto del Cron (`CRON_SECRET`, de 16 caracteres o más).
- CORS limitado al dominio del frontend.
- Los secretos van en variables de entorno, nunca en el repositorio (consulta `.env.example`).
- Consulta [docs/despliegue.md](docs/despliegue.md) para el límite de intentos del login y la política de datos de la demo.

## Licencia

[MIT](LICENSE) © 2026 Manuel Padilla Pi.