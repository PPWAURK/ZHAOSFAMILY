-- Exam candidate role: online exams are now open only to candidates,
-- examiners and question-bank admins (replaces exam_access_settings).
INSERT INTO `permissions` (`key`, `description`, `updated_at`) VALUES
  (
    'exam.online.take',
    'Access online exams and review materials (exam candidates)',
    CURRENT_TIMESTAMP(3)
  )
ON DUPLICATE KEY UPDATE
  `description` = VALUES(`description`),
  `updated_at` = CURRENT_TIMESTAMP(3);

INSERT INTO `roles` (`name`, `description`, `updated_at`) VALUES
  (
    'exam-candidate',
    'Exam candidate: may access online exams and review materials',
    CURRENT_TIMESTAMP(3)
  )
ON DUPLICATE KEY UPDATE
  `description` = VALUES(`description`),
  `updated_at` = CURRENT_TIMESTAMP(3);

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT `roles`.`id`, `permissions`.`id`
FROM `roles`
JOIN `permissions` ON `permissions`.`key` = 'exam.online.take'
WHERE `roles`.`name` IN ('exam-candidate', 'examiner', 'training-admin', 'super-admin');

-- The configurable access panel is replaced by the fixed role rule above.
DROP TABLE IF EXISTS `exam_access_settings`;

-- CreateTable
CREATE TABLE `exam_review_materials` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(200) NOT NULL,
    `description` VARCHAR(1000) NULL,
    `bucket` VARCHAR(100) NOT NULL,
    `object_key` VARCHAR(255) NOT NULL,
    `original_name` VARCHAR(255) NOT NULL,
    `size_bytes` INTEGER NOT NULL,
    `uploaded_by_user_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `exam_review_materials_object_key_key`(`object_key`),
    INDEX `exam_review_materials_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
