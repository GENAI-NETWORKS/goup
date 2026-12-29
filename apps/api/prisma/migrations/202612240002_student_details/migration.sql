-- Allow student imports without an email address.
ALTER TABLE "User" ALTER COLUMN "email" DROP NOT NULL;

-- Existing profiles retain their information.
ALTER TABLE "StudentProfile" ADD COLUMN "phone" TEXT NOT NULL DEFAULT '';
