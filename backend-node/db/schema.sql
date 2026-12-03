-- Esquema de la base de datos. Los datos de ejemplo los genera db/generate_seed.js (npm run seed → db/seed.sql).
-- Es el mismo esquema que usa la versión instalada en la tienda, donde lo rellena una carga desde el programa de caja;
-- por eso algunas tablas guardan el código que tenía cada fila en el origen (source_*).
-- Requiere MySQL 8.0.16 o superior (CHECK).

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP VIEW IF EXISTS `v_sales`;
DROP TABLE IF EXISTS `demo_update_days`;
DROP TABLE IF EXISTS `payments`;
DROP TABLE IF EXISTS `sale_lines`;
DROP TABLE IF EXISTS `tickets`;
DROP TABLE IF EXISTS `products`;
DROP TABLE IF EXISTS `families`;
DROP TABLE IF EXISTS `brands`;
DROP TABLE IF EXISTS `periods`;
DROP TABLE IF EXISTS `period_types`;
DROP TABLE IF EXISTS `clients`;
DROP TABLE IF EXISTS `users`;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `email` varchar(100) NOT NULL,
  `password` varchar(255) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Solo los datos que usa alguna pantalla: nada de teléfono, NIF ni email.
CREATE TABLE `clients` (
  `id` int NOT NULL AUTO_INCREMENT,
  `source_code` int unsigned NOT NULL,              -- código de cliente en el programa de caja
  `name` varchar(100) NOT NULL,
  `postal_code` varchar(10) DEFAULT NULL,
  `city` varchar(80) DEFAULT NULL,
  `province` varchar(80) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_clients_source` (`source_code`),
  KEY `idx_clients_name` (`name`),
  KEY `idx_clients_city` (`city`),
  KEY `idx_clients_province` (`province`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `brands` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(80) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_brands_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- kind decide cómo cuenta cada familia:
--   product  prendas: cuentan en totales y en rankings
--   service  arreglos: cuentan en el total, no en rankings de producto
--   discount descuentos del ticket que no se pudieron repartir entre prendas
--   payment  cobros de prendas apartadas: no son venta (contarían la venta dos veces)
CREATE TABLE `families` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(80) NOT NULL,
  `kind` enum('product','service','discount','payment') NOT NULL DEFAULT 'product',
  `category` varchar(80) DEFAULT NULL,              -- grupo de prenda
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_families_name` (`name`),
  KEY `idx_families_kind` (`kind`),
  KEY `idx_families_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Un producto por modelo. El color no va aquí: es de cada variante vendida.
-- Los productos comodín («Arreglo», «Descuento», «Cobro de apartado») no tienen source_code.
CREATE TABLE `products` (
  `id` int NOT NULL AUTO_INCREMENT,
  `source_code` varchar(20) DEFAULT NULL,           -- código del modelo en el programa de caja
  `name` varchar(120) NOT NULL,
  `brand_id` int NOT NULL,
  `family_id` int NOT NULL,
  `section` enum('mujer','hombre','unisex') NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_products_source` (`source_code`),
  KEY `idx_products_name` (`name`),
  KEY `idx_products_section` (`section`),
  CONSTRAINT `fk_products_brand` FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`),
  CONSTRAINT `fk_products_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Días ya generados por la actualización diaria de la demo (/api/internal/daily-demo-update): la clave primaria
-- impide generar dos veces el mismo día.
CREATE TABLE `demo_update_days` (
  `process_date` date NOT NULL,
  `processed_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`process_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- total = el total del ticket en caja. Sirve para comprobar en SQL que las líneas cuadran con la caja.
CREATE TABLE `tickets` (
  `id` int NOT NULL AUTO_INCREMENT,
  `source_year` smallint unsigned NOT NULL,         -- año del ticket
  `source_code` int unsigned NOT NULL,              -- número del ticket dentro del año
  `sold_at` datetime NOT NULL,
  `client_id` int DEFAULT NULL,                     -- NULL = cliente contado
  `total` decimal(10,2) NOT NULL,
  `pending` decimal(10,2) NOT NULL DEFAULT 0.00,    -- lo que falta por cobrar hoy (negativo = pagado de más)
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_tickets_source` (`source_year`,`source_code`),
  KEY `idx_tickets_sold_at` (`sold_at`),
  KEY `idx_tickets_client` (`client_id`),
  CONSTRAINT `fk_tickets_client` FOREIGN KEY (`client_id`) REFERENCES `clients` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Importes con IVA, como los cobra la caja.
--   units        con signo: negativo en devoluciones y en descuentos sin repartir
--   unit_price   PVP de la línea, antes de descuentos (siempre >= 0)
--   discount_pct descuento propio de la línea
--   amount       lo que pagó el cliente: con IVA y con los dos descuentos ya aplicados
--                (el de la línea y su parte del descuento del ticket). La suma de un ticket = tickets.total
--   unit_cost    PVD x (1 + IVA de la fecha + recargo de equivalencia): lo que la tienda paga de verdad.
--                NULL cuando el programa no tiene el coste: no se inventa.
CREATE TABLE `sale_lines` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ticket_id` int NOT NULL,
  `source_line` smallint unsigned NOT NULL,         -- número de línea dentro del ticket
  `product_id` int NOT NULL,
  `size` varchar(10) DEFAULT NULL,
  `color` varchar(40) DEFAULT NULL,
  `units` int NOT NULL,
  `unit_price` decimal(10,2) NOT NULL,
  `discount_pct` decimal(5,2) NOT NULL DEFAULT 0.00,
  `amount` decimal(10,2) NOT NULL,
  `unit_cost` decimal(10,2) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sale_lines_source` (`ticket_id`,`source_line`),
  KEY `idx_sale_lines_product` (`product_id`),
  KEY `idx_sale_lines_size` (`size`),
  KEY `idx_sale_lines_color` (`color`),
  CONSTRAINT `fk_sale_lines_ticket` FOREIGN KEY (`ticket_id`) REFERENCES `tickets` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sale_lines_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `chk_sale_lines_units` CHECK (`units` <> 0),
  CONSTRAINT `chk_sale_lines_price` CHECK (`unit_price` >= 0),
  CONSTRAINT `chk_sale_lines_cost` CHECK (`unit_cost` IS NULL OR `unit_cost` >= 0),
  CONSTRAINT `chk_sale_lines_discount` CHECK (`discount_pct` BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pagos de cada ticket. Un ticket puede tener varios y de días distintos (a cuenta y resto contado).
--   paid_on  día del pago
--   method   código de la forma de pago del programa de caja. Qué es dinero, devolución o vale lo decide backend-node/src/utils/cashRules.js
--   amount   lo cobrado (lo entregado menos el cambio), con signo. Las devoluciones (102, 106) salen en negativo.
CREATE TABLE `payments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ticket_id` int NOT NULL,
  `source_line` smallint unsigned NOT NULL,         -- número de línea del pago
  `paid_on` date NOT NULL,
  `method` smallint NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_payments_ticket` (`ticket_id`),
  KEY `idx_payments_paid_on` (`paid_on`, `method`),
  CONSTRAINT `fk_payments_ticket` FOREIGN KEY (`ticket_id`) REFERENCES `tickets` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `period_types` (
  `id` int NOT NULL AUTO_INCREMENT,
  `kind` enum('campaign','season') NOT NULL,
  `name` varchar(100) NOT NULL,
  `start_day` tinyint unsigned NOT NULL,
  `start_month` tinyint unsigned NOT NULL,
  `end_day` tinyint unsigned NOT NULL,
  `end_month` tinyint unsigned NOT NULL,
  `first_year` smallint unsigned NOT NULL,
  `repeats` tinyint(1) NOT NULL DEFAULT 1,
  `last_year` smallint unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_period_types_kind_name` (`kind`,`name`),
  CONSTRAINT `chk_period_types_last_year` CHECK (`last_year` IS NULL OR `last_year` >= `first_year`),
  CONSTRAINT `chk_period_types_days` CHECK (`start_day` BETWEEN 1 AND 31 AND `end_day` BETWEEN 1 AND 31),
  CONSTRAINT `chk_period_types_months` CHECK (`start_month` BETWEEN 1 AND 12 AND `end_month` BETWEEN 1 AND 12)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `periods` (
  `id` int NOT NULL AUTO_INCREMENT,
  `period_type_id` int NOT NULL,
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `expenses` decimal(10,2) NOT NULL DEFAULT 0.00,
  `skipped` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_periods_type_start` (`period_type_id`,`start_date`),
  KEY `idx_periods_start_date` (`start_date`),
  KEY `idx_periods_end_date` (`end_date`),
  CONSTRAINT `fk_periods_type` FOREIGN KEY (`period_type_id`) REFERENCES `period_types` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_periods_dates` CHECK (`end_date` >= `start_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- De aquí leen todas las estadísticas.
--   cost y profit son NULL si la línea no tiene coste: el margen se calcula solo con las que lo tienen.
--   is_return mira también la familia: un descuento sin repartir también lleva units = -1 y no es una devolución.
--   En una devolución amount, cost y profit salen en negativo: la venta se anula entera.
--   Solo las ventas cuya hora ya ha llegado: la actualización diaria de la demo crea el día entero por la mañana
--   (ver docs/actualizacion-diaria-datos-demo.md).
CREATE OR REPLACE VIEW `v_sales` AS
SELECT
  l.id,
  t.id AS ticket_id,
  t.sold_at,
  DATE(t.sold_at) AS sale_date,
  t.client_id,
  p.id AS product_id,
  p.name AS product,
  p.section,
  b.name AS brand,
  f.name AS family,
  f.kind,
  f.category AS family_category,
  l.size,
  l.color,
  l.units,
  (l.units < 0 AND f.kind = 'product') AS is_return,
  l.unit_price,
  l.discount_pct,
  l.unit_cost,
  l.amount,
  ROUND(l.unit_cost * l.units, 2) AS cost,
  ROUND(l.amount - l.unit_cost * l.units, 2) AS profit
FROM sale_lines l
JOIN tickets t ON t.id = l.ticket_id
JOIN products p ON p.id = l.product_id
JOIN brands b ON b.id = p.brand_id
JOIN families f ON f.id = p.family_id
WHERE t.sold_at <= NOW();
