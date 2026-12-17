-- AlterTable: object key of the single-page PDF for a printed recipe card.
ALTER TABLE `recipes` ADD COLUMN `card_pdf_object_key` VARCHAR(255) NULL;
