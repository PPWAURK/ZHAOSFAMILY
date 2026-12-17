-- Printed mise-en-place card fields that have no dedicated column.
ALTER TABLE `recipes`
  ADD COLUMN `card_details` JSON NULL;

-- Original quantity text (e.g. "6 pots (1 pot/220g)"); quantity/unit hold the parsed lead value.
ALTER TABLE `recipe_ingredients`
  ADD COLUMN `raw_quantity` VARCHAR(255) NULL;
