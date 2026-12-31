CREATE TABLE `DemoBooking` (
  `id` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `city` VARCHAR(191) NOT NULL,
  `institution` VARCHAR(191) NOT NULL,
  `profile` VARCHAR(191) NOT NULL,
  `domain` VARCHAR(191) NOT NULL,
  `date` VARCHAR(191) NOT NULL,
  `time` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `DemoBooking_createdAt_idx`(`createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
