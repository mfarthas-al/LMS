-- Unit and lesson numbers are shown from their position, so positions must run 1, 2, 3...
-- with no gaps (older data started at 0, and deletes used to leave gaps).
UPDATE "Unit" u
SET "position" = r.n
FROM (SELECT "id", ROW_NUMBER() OVER (PARTITION BY "courseId" ORDER BY "position", "createdAt") AS n FROM "Unit") r
WHERE u."id" = r."id";

UPDATE "Lesson" l
SET "position" = r.n
FROM (SELECT "id", ROW_NUMBER() OVER (PARTITION BY "unitId" ORDER BY "position", "createdAt") AS n FROM "Lesson") r
WHERE l."id" = r."id";
