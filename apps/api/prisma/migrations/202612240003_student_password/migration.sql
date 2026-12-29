-- Store generated 8-character passwords for student profiles.
ALTER TABLE "StudentProfile" ADD COLUMN "password" TEXT NOT NULL DEFAULT '';

-- Backfill any existing student profiles with an 8-character password.
UPDATE "StudentProfile"
SET "password" = substr(md5(random()::text || id::text), 1, 8)
WHERE "password" = '';
