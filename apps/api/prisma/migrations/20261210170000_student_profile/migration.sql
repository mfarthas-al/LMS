-- Student profile: grade (1-11 or A/L), medium, gender, postal address.
ALTER TABLE "User" ADD COLUMN "grade" TEXT;
ALTER TABLE "User" ADD COLUMN "gradeYear" INTEGER;
ALTER TABLE "User" ADD COLUMN "medium" TEXT;
ALTER TABLE "User" ADD COLUMN "gender" TEXT;
ALTER TABLE "User" ADD COLUMN "addressLine1" TEXT;
ALTER TABLE "User" ADD COLUMN "addressLine2" TEXT;
ALTER TABLE "User" ADD COLUMN "city" TEXT;
ALTER TABLE "User" ADD COLUMN "district" TEXT;
ALTER TABLE "User" ADD COLUMN "postalCode" TEXT;

-- A/L students already said so at sign-up; O/L students are asked whether they are in grade 10 or 11.
UPDATE "User" SET "grade" = 'AL', "gradeYear" = EXTRACT(YEAR FROM now() AT TIME ZONE 'Asia/Colombo')::int
WHERE "role" = 'STUDENT' AND "level" = 'AL';

-- Printed handouts.
ALTER TABLE "Unit" ADD COLUMN "hasHandout" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "HandoutRequest" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "address" TEXT NOT NULL,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "postedAt" TIMESTAMP(3),
    "postedById" TEXT,
    CONSTRAINT "HandoutRequest_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "HandoutRequest_studentId_unitId_key" ON "HandoutRequest"("studentId", "unitId");
CREATE INDEX "HandoutRequest_status_requestedAt_idx" ON "HandoutRequest"("status", "requestedAt");
ALTER TABLE "HandoutRequest" ADD CONSTRAINT "HandoutRequest_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HandoutRequest" ADD CONSTRAINT "HandoutRequest_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HandoutRequest" ADD CONSTRAINT "HandoutRequest_postedById_fkey" FOREIGN KEY ("postedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
