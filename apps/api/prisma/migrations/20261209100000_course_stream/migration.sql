-- AlterTable
ALTER TABLE "Course" ADD COLUMN "stream" TEXT;

-- CreateIndex
CREATE INDEX "Course_stream_idx" ON "Course"("stream");
