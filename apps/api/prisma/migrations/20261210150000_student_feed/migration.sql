-- Student dashboard feed: "new lesson" cards and seminar announcements.

-- When a lesson first became watchable (has a video and its subject is published).
ALTER TABLE "Lesson" ADD COLUMN "publishedAt" TIMESTAMP(3);
CREATE INDEX "Lesson_publishedAt_idx" ON "Lesson"("publishedAt");
-- Existing watchable lessons count as published when they were created, so they don't all show as new.
UPDATE "Lesson" l
SET "publishedAt" = l."createdAt"
FROM "Unit" u, "Course" c
WHERE l."unitId" = u."id" AND u."courseId" = c."id"
  AND c."isPublished" = true AND l."youtubeVideoId" IS NOT NULL;

-- Seminars: a kind, a start time, an optional link, and who they are for.
ALTER TABLE "Announcement" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'GENERAL';
ALTER TABLE "Announcement" ADD COLUMN "eventAt" TIMESTAMP(3);
ALTER TABLE "Announcement" ADD COLUMN "joinUrl" TEXT;
ALTER TABLE "Announcement" ADD COLUMN "audienceLevel" TEXT;
ALTER TABLE "Announcement" ADD COLUMN "audienceStream" TEXT;
CREATE INDEX "Announcement_kind_eventAt_idx" ON "Announcement"("kind", "eventAt");

-- Cards a student closed.
CREATE TABLE "FeedDismissal" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "dismissedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FeedDismissal_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "FeedDismissal_userId_key_key" ON "FeedDismissal"("userId", "key");
ALTER TABLE "FeedDismissal" ADD CONSTRAINT "FeedDismissal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
