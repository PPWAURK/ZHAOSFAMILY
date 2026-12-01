-- Who may take online exams. Seeded locked: examiners only.
CREATE TABLE `exam_access_settings` (
    `id` INTEGER NOT NULL,
    `is_restricted` BOOLEAN NOT NULL DEFAULT false,
    `allowed_role_ids` JSON NOT NULL,
    `updated_by_user_id` INTEGER NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `exam_access_settings` (`id`, `is_restricted`, `allowed_role_ids`, `updated_at`)
VALUES (1, true, JSON_ARRAY(), NOW(3));
