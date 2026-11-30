-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "publishedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Lesson" ADD COLUMN     "description" TEXT,
ADD COLUMN     "isFreePreview" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Course_isPublished_idx" ON "Course"("isPublished");
