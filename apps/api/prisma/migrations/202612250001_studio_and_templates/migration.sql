-- Add question approval status, template versioning/description/selectionMode, and hand-picked questions.
CREATE TYPE "QuestionStatus" AS ENUM ('DRAFT', 'APPROVED');
CREATE TYPE "SelectionMode" AS ENUM ('RANDOM', 'PICKED');

ALTER TABLE "Question" ADD COLUMN "status" "QuestionStatus" NOT NULL DEFAULT 'APPROVED';
DROP INDEX IF EXISTS "Question_domainId_difficulty_idx";
CREATE INDEX "Question_domainId_difficulty_status_idx" ON "Question"("domainId", "difficulty", "status");

ALTER TABLE "Test" ADD COLUMN "description" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Test" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Test" ADD COLUMN "parentId" TEXT;
ALTER TABLE "Test" ADD COLUMN "selectionMode" "SelectionMode" NOT NULL DEFAULT 'RANDOM';

CREATE TABLE "TestQuestion" (
  "id" TEXT NOT NULL,
  "testId" TEXT NOT NULL,
  "questionId" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  CONSTRAINT "TestQuestion_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TestQuestion_testId_questionId_key" ON "TestQuestion"("testId", "questionId");
CREATE INDEX "TestQuestion_testId_position_idx" ON "TestQuestion"("testId", "position");
ALTER TABLE "TestQuestion" ADD CONSTRAINT "TestQuestion_testId_fkey" FOREIGN KEY ("testId") REFERENCES "Test"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TestQuestion" ADD CONSTRAINT "TestQuestion_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;
