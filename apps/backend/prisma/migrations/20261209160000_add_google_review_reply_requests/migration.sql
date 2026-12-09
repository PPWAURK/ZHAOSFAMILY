-- Reply to Google reviews from the dashboard: the request is stored here and
-- n8n posts it to Google, then reports SENT or FAILED. Additive only.

-- AlterTable
ALTER TABLE `google_reviews`
    ADD COLUMN `reply_status` VARCHAR(10) NULL,
    ADD COLUMN `reply_request_text` TEXT NULL,
    ADD COLUMN `reply_requested_by` INTEGER NULL,
    ADD COLUMN `reply_requested_at` DATETIME(3) NULL,
    ADD COLUMN `reply_error` VARCHAR(255) NULL;

-- CreateIndex
CREATE INDEX `google_reviews_reply_status_idx` ON `google_reviews`(`reply_status`);
