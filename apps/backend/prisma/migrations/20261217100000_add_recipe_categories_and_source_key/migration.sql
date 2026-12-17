-- Recipe categories as a reference table; recipes reference it via category_id.
-- source_key makes the PDF import idempotent (one key per printed card).
CREATE TABLE `recipe_categories` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(40) NOT NULL,
  `name_zh` VARCHAR(100) NOT NULL,
  `name_fr` VARCHAR(100) NOT NULL,
  `sort_order` INTEGER NOT NULL DEFAULT 0,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  UNIQUE INDEX `recipe_categories_code_key`(`code`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `recipe_categories` (`code`, `name_zh`, `name_fr`, `sort_order`) VALUES
  ('drink', '饮品', 'Boisson', 0),
  ('sauce_base', '基础酱汁', 'Sauces de base', 10),
  ('sauce_bun', '馍类酱汁', 'Sauces pour mo', 11),
  ('sauce_cold_hot_starter', '冷热前菜类酱汁', 'Sauces entrées froides et chaudes', 12),
  ('sauce_liangpi', '凉皮类酱汁', 'Sauces liangpi', 13),
  ('sauce_dessert_drink', '甜品与饮品酱汁', 'Sauces desserts et boissons', 14),
  ('sauce_rice', '饭类产品酱汁', 'Sauces riz', 15),
  ('semi_base', '基础半成品', 'Semi-finis de base', 20),
  ('semi_cold_starter', '冷前菜半成品', 'Semi-finis entrées froides', 21),
  ('semi_hot_starter', '热前菜半成品', 'Semi-finis entrées chaudes', 22),
  ('semi_bun', '馍半成品', 'Semi-finis mo', 23),
  ('semi_noodle', '面条半成品', 'Semi-finis nouilles', 24),
  ('semi_liangpi', '凉皮/凉面半成品', 'Semi-finis liangpi / liangmian', 25),
  ('semi_claypot', '砂锅半成品', 'Semi-finis cocotte', 26),
  ('semi_rice', '米饭半成品', 'Semi-finis riz', 27),
  ('semi_dessert', '甜品半成品', 'Semi-finis desserts', 28),
  ('semi_drink', '饮料半成品', 'Semi-finis boissons', 29);

ALTER TABLE `recipes`
  ADD COLUMN `category_id` INTEGER NULL,
  ADD COLUMN `source_key` VARCHAR(64) NULL,
  ADD UNIQUE INDEX `recipes_source_key_key`(`source_key`),
  ADD INDEX `recipes_category_id_idx`(`category_id`),
  ADD CONSTRAINT `recipes_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `recipe_categories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: existing recipes whose category text is the drink category.
UPDATE `recipes` r
  JOIN `recipe_categories` c ON c.`code` = 'drink'
  SET r.`category_id` = c.`id`
  WHERE r.`category` = '饮品';
