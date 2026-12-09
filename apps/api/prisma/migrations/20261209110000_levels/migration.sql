-- Courses: exam level (OL / AL). The stream column (A/L only) was added in 20261209100000_course_stream.
DROP INDEX "Course_stream_idx";
ALTER TABLE "Course" ADD COLUMN "level" TEXT;
CREATE INDEX "Course_level_stream_idx" ON "Course"("level", "stream");

-- Students: exam level and A/L stream, chosen at sign-up.
ALTER TABLE "User" ADD COLUMN "level" TEXT;
ALTER TABLE "User" ADD COLUMN "stream" TEXT;
