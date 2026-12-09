-- Units are what students buy. A course is now a subject package: its price is the sum of its
-- unit prices minus an optional "buy all units" discount.

ALTER TABLE "Course" ADD COLUMN "discountPercent" INTEGER NOT NULL DEFAULT 0;

-- Units without a price: share the old course price evenly, rounded to whole rupees.
UPDATE "Unit" u
SET "priceCents" = (
  SELECT ROUND(c."priceCents"::numeric / GREATEST((SELECT COUNT(*) FROM "Unit" u2 WHERE u2."courseId" = u."courseId"), 1) / 100) * 100
  FROM "Course" c
  WHERE c."id" = u."courseId"
)
WHERE u."priceCents" IS NULL;

ALTER TABLE "Unit" ALTER COLUMN "priceCents" SET DEFAULT 0;
ALTER TABLE "Unit" ALTER COLUMN "priceCents" SET NOT NULL;

-- Course price = price of all units together (no discount yet).
UPDATE "Course" c
SET "priceCents" = COALESCE((SELECT SUM(u."priceCents") FROM "Unit" u WHERE u."courseId" = c."id"), 0);

-- One enrollment per student per unit (course-level enrollments keep unitId NULL).
CREATE UNIQUE INDEX "Enrollment_studentId_unitId_key" ON "Enrollment"("studentId", "unitId");
CREATE INDEX "Payment_unitId_idx" ON "Payment"("unitId");
