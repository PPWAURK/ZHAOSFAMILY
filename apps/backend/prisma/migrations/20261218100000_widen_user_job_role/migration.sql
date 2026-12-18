-- AlterTable: users.job_role holds every assigned role comma-joined. At
-- VARCHAR(191) a manager with ~11 positions could not be given another one
-- (Prisma error "value too long for column job_role"). 1024 fits all active
-- training positions plus the built-in roles with room to spare.
ALTER TABLE `users` MODIFY `job_role` VARCHAR(1024) NULL;
