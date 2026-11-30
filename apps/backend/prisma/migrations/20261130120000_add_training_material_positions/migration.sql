-- CreateTable
CREATE TABLE `training_material_positions` (
    `material_id` INTEGER NOT NULL,
    `position_id` VARCHAR(40) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `training_material_positions_position_id_idx`(`position_id`),
    PRIMARY KEY (`material_id`, `position_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `training_material_positions` ADD CONSTRAINT `training_material_positions_material_id_fkey` FOREIGN KEY (`material_id`) REFERENCES `training_materials`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: every existing material keeps its single position as one join row.
INSERT INTO `training_material_positions` (`material_id`, `position_id`)
SELECT `id`, `position_id` FROM `training_materials`;
