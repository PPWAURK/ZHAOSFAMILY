-- Google reviews: the tables that replace the Lark Base "ZHAO | Google Reviews
-- Intelligence". n8n reads and writes them through /api/google-reviews/pipeline;
-- staff work on them in the web dashboard. Additive only.

-- CreateTable
CREATE TABLE `google_review_stores` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `store_id` VARCHAR(20) NOT NULL,
    `restaurant_id` INTEGER NULL,
    `store_name` VARCHAR(191) NOT NULL,
    `region` VARCHAR(60) NULL,
    `google_maps_url` VARCHAR(1000) NULL,
    `gbp_location_id` VARCHAR(191) NULL,
    `place_id` VARCHAR(191) NULL,
    `collection_mode` VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `monthly_review_target` INTEGER NULL,
    `manager_user_id` INTEGER NULL,
    `reviewer_user_id` INTEGER NULL,
    `last_sync_at` DATETIME(3) NULL,
    `last_sync_status` VARCHAR(20) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `google_review_stores_store_id_key`(`store_id`),
    UNIQUE INDEX `google_review_stores_restaurant_id_key`(`restaurant_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `google_reviews` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `review_key` VARCHAR(255) NOT NULL,
    `store_id` VARCHAR(20) NOT NULL,
    `store_name` VARCHAR(191) NULL,
    `google_review_id` VARCHAR(255) NULL,
    `rating` INTEGER NULL,
    `review_created_at` DATETIME(3) NULL,
    `cycle_label` VARCHAR(60) NULL,
    `review_updated_at` DATETIME(3) NULL,
    `created_at_approx` BOOLEAN NOT NULL DEFAULT false,
    `first_seen_at` DATETIME(3) NULL,
    `review_text` TEXT NULL,
    `has_reply` BOOLEAN NOT NULL DEFAULT false,
    `reply_text` TEXT NULL,
    `reply_updated_at` DATETIME(3) NULL,
    `source` VARCHAR(20) NULL,
    `last_seen_at` DATETIME(3) NULL,
    `classification` JSON NULL,
    `ai_reason` TEXT NULL,
    `cat_service` INTEGER NULL,
    `cat_ambiance` INTEGER NULL,
    `cat_qualite` INTEGER NULL,
    `cat_hygiene` INTEGER NULL,
    `cat_securite_alimentaire` INTEGER NULL,
    `cat_indisponible` INTEGER NULL,
    `status` VARCHAR(20) NULL,
    `manager_note` TEXT NULL,
    `product` VARCHAR(255) NULL,
    `reviewer_categories` JSON NULL,
    `feedback_note` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `google_reviews_review_key_key`(`review_key`),
    INDEX `google_reviews_store_id_review_created_at_idx`(`store_id`, `review_created_at`),
    INDEX `google_reviews_rating_idx`(`rating`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `google_review_daily` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `daily_key` VARCHAR(60) NOT NULL,
    `store_id` VARCHAR(20) NOT NULL,
    `review_date` DATE NOT NULL,
    `total_count` INTEGER NOT NULL DEFAULT 0,
    `negative_count` INTEGER NOT NULL DEFAULT 0,
    `synced_at` DATETIME(3) NULL,

    UNIQUE INDEX `google_review_daily_daily_key_key`(`daily_key`),
    INDEX `google_review_daily_store_id_review_date_idx`(`store_id`, `review_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `google_review_snapshots` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `snapshot_key` VARCHAR(60) NOT NULL,
    `store_id` VARCHAR(20) NOT NULL,
    `observed_date` DATE NOT NULL,
    `review_total` INTEGER NULL,
    `average_rating` DOUBLE NULL,
    `source` VARCHAR(20) NULL,
    `captured_by` VARCHAR(191) NULL,
    `evidence_url` VARCHAR(1000) NULL,
    `capture_status` VARCHAR(20) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `google_review_snapshots_snapshot_key_key`(`snapshot_key`),
    INDEX `google_review_snapshots_store_id_observed_date_idx`(`store_id`, `observed_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `google_review_monthly_metrics` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `month_key` VARCHAR(40) NOT NULL,
    `store_id` VARCHAR(20) NOT NULL,
    `month` VARCHAR(7) NOT NULL,
    `start_total` INTEGER NULL,
    `end_total` INTEGER NULL,
    `net_growth` INTEGER NULL,
    `new_reviews_by_date` INTEGER NULL,
    `growth_rate` DOUBLE NULL,
    `avg_rating_end` DOUBLE NULL,
    `rating_delta` DOUBLE NULL,
    `review_per_1000_orders` DOUBLE NULL,
    `data_quality` VARCHAR(20) NULL,
    `anomaly_note` TEXT NULL,
    `start_snapshot_date` DATE NULL,
    `end_snapshot_date` DATE NULL,
    `computed_at` DATETIME(3) NULL,

    UNIQUE INDEX `google_review_monthly_metrics_month_key_key`(`month_key`),
    INDEX `google_review_monthly_metrics_month_idx`(`month`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `google_store_scorecards` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `score_key` VARCHAR(40) NOT NULL,
    `store_id` VARCHAR(20) NOT NULL,
    `store_name` VARCHAR(191) NULL,
    `month` VARCHAR(7) NOT NULL,
    `cycle_label` VARCHAR(60) NULL,
    `review_target` INTEGER NULL,
    `new_reviews` INTEGER NULL,
    `negative_count` INTEGER NULL,
    `completion_rate` DOUBLE NULL,
    `completion_met` DOUBLE NULL,
    `completion_mid` DOUBLE NULL,
    `completion_low` DOUBLE NULL,
    `negative_rate` DOUBLE NULL,
    `review_penalty` DOUBLE NULL,
    `target_bonus` DOUBLE NULL,
    `google_score` DOUBLE NULL,
    `case_count` INTEGER NULL,
    `score_note` TEXT NULL,
    `computed_at` DATETIME(3) NULL,

    UNIQUE INDEX `google_store_scorecards_score_key_key`(`score_key`),
    INDEX `google_store_scorecards_month_idx`(`month`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `google_ai_reports` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `report_key` VARCHAR(40) NOT NULL,
    `store_id` VARCHAR(20) NOT NULL,
    `store_name` VARCHAR(191) NULL,
    `month` VARCHAR(7) NOT NULL,
    `cycle_label` VARCHAR(60) NULL,
    `recap` TEXT NULL,
    `negative_reviews` MEDIUMTEXT NULL,
    `summary` TEXT NULL,
    `positive_topics` TEXT NULL,
    `negative_topics` TEXT NULL,
    `verified_facts` TEXT NULL,
    `hypotheses` TEXT NULL,
    `evidence_refs` TEXT NULL,
    `recommendations` TEXT NULL,
    `confidence` VARCHAR(10) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'REVIEW',
    `reviewed_by_user_id` INTEGER NULL,
    `reviewed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `google_ai_reports_report_key_key`(`report_key`),
    INDEX `google_ai_reports_month_status_idx`(`month`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `google_review_stores` ADD CONSTRAINT `google_review_stores_restaurant_id_fkey` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;


-- Permissions: super-admin gets all three; store managers (and partners) see
-- and handle their own stores' reviews.
INSERT INTO `permissions` (`key`, `description`, `updated_at`) VALUES
  ('reviews.view', 'View Google reviews of every store', CURRENT_TIMESTAMP(3)),
  ('reviews.view_store', 'View and handle Google reviews of own stores', CURRENT_TIMESTAMP(3)),
  ('reviews.manage', 'Manage Google review settings, AI reports and corrections', CURRENT_TIMESTAMP(3))
ON DUPLICATE KEY UPDATE
  `description` = VALUES(`description`),
  `updated_at` = CURRENT_TIMESTAMP(3);

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT `roles`.`id`, `permissions`.`id`
FROM `roles`
JOIN `permissions` ON `permissions`.`key` IN ('reviews.view', 'reviews.view_store', 'reviews.manage')
WHERE `roles`.`name` = 'super-admin';

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT `roles`.`id`, `permissions`.`id`
FROM `roles`
JOIN `permissions` ON `permissions`.`key` = 'reviews.view_store'
WHERE `roles`.`name` IN ('store-manager', 'store-manager-partner');
