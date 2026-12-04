-- Office marketing expenses: printed items per month, quantities per store,
-- and the monthly advertising fee of each store.
CREATE TABLE `marketing_items` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `month` CHAR(7) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `price_mode` VARCHAR(5) NOT NULL DEFAULT 'unit',
  `price` DECIMAL(12, 6) NULL,
  `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

  UNIQUE INDEX `marketing_items_month_name_key`(`month`, `name`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `marketing_quantities` (
  `item_id` INTEGER NOT NULL,
  `restaurant_id` INTEGER NOT NULL,
  `quantity` INTEGER NOT NULL,

  INDEX `marketing_quantities_restaurant_id_idx`(`restaurant_id`),
  PRIMARY KEY (`item_id`, `restaurant_id`),
  CONSTRAINT `marketing_quantities_item_id_fkey`
    FOREIGN KEY (`item_id`) REFERENCES `marketing_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `marketing_quantities_restaurant_id_fkey`
    FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `marketing_ad_fees` (
  `month` CHAR(7) NOT NULL,
  `restaurant_id` INTEGER NOT NULL,
  `amount` DECIMAL(10, 2) NOT NULL,

  INDEX `marketing_ad_fees_restaurant_id_idx`(`restaurant_id`),
  PRIMARY KEY (`month`, `restaurant_id`),
  CONSTRAINT `marketing_ad_fees_restaurant_id_fkey`
    FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
