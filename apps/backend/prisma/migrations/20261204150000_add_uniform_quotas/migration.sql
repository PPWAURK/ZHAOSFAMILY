-- Uniform quotas: yearly pieces per person for each uniform kind, the products
-- that belong to each kind, the headcount of each store, and the flag of order
-- lines charged above the quota. A kind without a per-person figure, or a store
-- without a headcount, is not limited.
CREATE TABLE `uniform_items` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `name_zh` VARCHAR(60) NOT NULL,
  `name_fr` VARCHAR(60) NOT NULL,
  `per_person_per_year` INTEGER NULL,
  `sort_order` INTEGER NOT NULL DEFAULT 0,

  UNIQUE INDEX `uniform_items_name_zh_key`(`name_zh`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `uniform_item_products` (
  `product_id` BIGINT UNSIGNED NOT NULL,
  `item_id` INTEGER NOT NULL,

  INDEX `uniform_item_products_item_id_idx`(`item_id`),
  PRIMARY KEY (`product_id`),
  CONSTRAINT `uniform_item_products_product_id_fkey`
    FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `uniform_item_products_item_id_fkey`
    FOREIGN KEY (`item_id`) REFERENCES `uniform_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `uniform_store_headcounts` (
  `restaurant_id` INTEGER NOT NULL,
  `headcount` INTEGER NOT NULL,

  PRIMARY KEY (`restaurant_id`),
  CONSTRAINT `uniform_store_headcounts_restaurant_id_fkey`
    FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `uniform_settings` (
  `id` INTEGER NOT NULL DEFAULT 1,
  `quota_multiplier` INTEGER NOT NULL DEFAULT 2,

  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `purchase_order_items`
  ADD COLUMN `over_quota` BOOLEAN NOT NULL DEFAULT false;

INSERT INTO `uniform_settings` (`id`, `quota_multiplier`) VALUES (1, 2);

INSERT INTO `uniform_items` (`name_zh`, `name_fr`, `sort_order`) VALUES
  ('帽子', 'Casquette', 1),
  ('短袖', 'T-shirt', 2),
  ('卫衣', 'Sweat', 3),
  ('围裙', 'Tablier', 4);

-- Link the ZHAO Bureau uniform products by their catalogue name.
INSERT INTO `uniform_item_products` (`product_id`, `item_id`)
SELECT p.`id`, i.`id`
FROM `products` p
JOIN `uniform_items` i ON i.`name_zh` = CASE p.`nom_cn`
  WHEN '工服帽子' THEN '帽子'
  WHEN '工服T恤' THEN '短袖'
  WHEN '卫衣' THEN '卫衣'
  WHEN '工服围裙' THEN '围裙'
END
WHERE p.`supplier_id` = 8;
