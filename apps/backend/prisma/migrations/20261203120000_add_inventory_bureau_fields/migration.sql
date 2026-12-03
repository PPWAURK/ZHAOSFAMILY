-- Purchase price, idempotency key, and order movements tied to their store and order date.
ALTER TABLE `inventory_movements`
  ADD COLUMN `total_price_ht` DECIMAL(10, 2) NULL,
  ADD COLUMN `dedupe_key` VARCHAR(100) NULL;

CREATE UNIQUE INDEX `inventory_movements_dedupe_key_key` ON `inventory_movements`(`dedupe_key`);
CREATE INDEX `inventory_movements_source_occurred_at_idx` ON `inventory_movements`(`source`, `occurred_at`);

-- Existing order movements: attach the ordering store and the order's creation date.
UPDATE `inventory_movements` m
JOIN `purchase_orders` o ON o.`id` = CAST(m.`source_id` AS UNSIGNED)
SET m.`restaurant_id` = o.`restaurant_id`,
    m.`occurred_at` = o.`created_at`
WHERE m.`source` IN ('order', 'order-update', 'order-delete')
  AND m.`source_id` REGEXP '^[0-9]+$';

-- Office inventory management (Bureau / Emballage tabs).
INSERT INTO `permissions` (`key`, `description`, `updated_at`)
SELECT 'inventory.bureau.manage', 'Manage office inventory: overview, purchases, monthly withdrawals', NOW(3)
WHERE NOT EXISTS (
  SELECT 1 FROM `permissions` WHERE `key` = 'inventory.bureau.manage'
);

INSERT INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.`id`, p.`id`
FROM `roles` r
JOIN `permissions` p ON p.`key` = 'inventory.bureau.manage'
WHERE r.`name` = 'super-admin'
  AND NOT EXISTS (
    SELECT 1 FROM `role_permissions` rp
    WHERE rp.`role_id` = r.`id` AND rp.`permission_id` = p.`id`
  );
